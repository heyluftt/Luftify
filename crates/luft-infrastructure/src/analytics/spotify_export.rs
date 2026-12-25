//! Plays from Spotify's "Extended streaming history", kept as listening
//! sessions next to the ones Luftify recorded itself.
use std::collections::{HashMap, HashSet};

use chrono::Utc;
use serde::Serialize;
use sqlx::{QueryBuilder, Row, Sqlite, Transaction};

use super::{
    MILLIS_PER_DAY, TrackSnapshot, creator_key, non_negative, upsert_track_snapshot, validate_track_snapshot,
};
use crate::database::{Database, DatabaseError};

mod parse;
pub use parse::{ExportFile, ExportPlay, parse_export_file};

pub(super) const SOURCE: &str = "spotifyExport";
// clocks differ, pauses stretch a session
const SAME_PLAY_SLACK_MS: i64 = 90_000;
const QUALIFIED_MS: u64 = 30_000;
const ROWS_PER_STATEMENT: usize = 400;
// short, so the player gets its own writes in
const ROWS_PER_COMMIT: usize = 4_000;
/// `reason_end` values where the listener moved on by hand.
const MOVED_ON: [&str; 3] = ["fwdbtn", "backbtn", "endplay"];
const UNKNOWN_TITLE: &str = "Unbekannter Titel";

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportImport {
    pub imported: u64,
    pub already_known: u64,
    /// Luftify recorded the same play itself.
    pub overlapping: u64,
    pub ignored: u64,
    pub first_ms: Option<i64>,
    pub last_ms: Option<i64>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportStatus {
    pub plays: u64,
    pub first_ms: Option<i64>,
    pub last_ms: Option<i64>,
}

impl Database {
    /// Safe to repeat: a play already stored is left alone, and songs Luftify
    /// knows keep their details.
    pub async fn import_spotify_export(&self, plays: &[ExportPlay]) -> Result<ExportImport, DatabaseError> {
        let now = Utc::now().timestamp_millis();
        let own = self.own_plays().await?;
        let artists = self.linked_artists().await?;
        let mut known_tracks = self.known_tracks().await?;
        let mut result = ExportImport::default();

        let mut accepted = Vec::with_capacity(plays.len());
        for play in plays {
            let started = started_at(play);
            if play.ended_at_ms > now.saturating_add(MILLIS_PER_DAY) {
                result.ignored += 1;
                continue;
            }
            let recorded_here = own.get(play.track_uri.as_str()).is_some_and(|spans| {
                spans.iter().any(|(from, to)| {
                    *from <= play.ended_at_ms + SAME_PLAY_SLACK_MS && *to >= started - SAME_PLAY_SLACK_MS
                })
            });
            if recorded_here {
                result.overlapping += 1;
                continue;
            }
            result.first_ms = Some(result.first_ms.map_or(started, |first| first.min(started)));
            result.last_ms = Some(result.last_ms.map_or(play.ended_at_ms, |last| last.max(play.ended_at_ms)));
            accepted.push(play);
        }

        for batch in accepted.chunks(ROWS_PER_COMMIT) {
            let mut transaction = self.pool().begin().await?;
            for rows in batch.chunks(ROWS_PER_STATEMENT) {
                insert_new_tracks(&mut transaction, rows, &mut known_tracks, &artists, now).await?;
                let inserted = insert_sessions(&mut transaction, rows, now).await?;
                result.imported += inserted;
                result.already_known += (rows.len() as u64).saturating_sub(inserted);
            }
            transaction.commit().await?;
        }
        Ok(result)
    }

    pub async fn spotify_export_status(&self) -> Result<ExportStatus, DatabaseError> {
        let row = sqlx::query(
            "SELECT COUNT(*) AS plays, MIN(started_at_ms) AS first_ms, MAX(ended_at_ms) AS last_ms
             FROM listening_sessions WHERE source = ?",
        )
        .bind(SOURCE)
        .fetch_one(self.pool())
        .await?;
        Ok(ExportStatus {
            plays: non_negative(row.try_get("plays")?),
            first_ms: row.try_get("first_ms")?,
            last_ms: row.try_get("last_ms")?,
        })
    }

    /// songs also heard in Luftify stay
    pub async fn remove_spotify_export(&self) -> Result<u64, DatabaseError> {
        let mut transaction = self.pool().begin().await?;
        let removed: i64 = sqlx::query("SELECT COUNT(*) AS plays FROM listening_sessions WHERE source = ?")
            .bind(SOURCE)
            .fetch_one(&mut *transaction)
            .await?
            .try_get("plays")?;
        sqlx::query(
            "DELETE FROM analytics_tracks
             WHERE track_uri IN (SELECT track_uri FROM listening_sessions WHERE source = ?1)
               AND track_uri NOT IN (SELECT track_uri FROM listening_sessions WHERE source <> ?1)",
        )
        .bind(SOURCE)
        .execute(&mut *transaction)
        .await?;
        // the cascade took most of them already
        sqlx::query("DELETE FROM listening_sessions WHERE source = ?")
            .bind(SOURCE)
            .execute(&mut *transaction)
            .await?;
        sqlx::query("DELETE FROM analytics_track_creators WHERE track_uri NOT IN (SELECT track_uri FROM analytics_tracks)")
            .execute(&mut *transaction)
            .await?;
        transaction.commit().await?;
        Ok(non_negative(removed))
    }

    /// most listened first
    pub async fn imported_tracks_missing_details(&self, limit: u32) -> Result<Vec<String>, DatabaseError> {
        let rows = sqlx::query(
            "SELECT tracks.track_uri
             FROM analytics_tracks tracks
             JOIN listening_sessions sessions ON sessions.track_uri = tracks.track_uri
             WHERE tracks.cover_uri IS NULL AND tracks.track_uri LIKE 'spotify:track:%'
             GROUP BY tracks.track_uri
             HAVING SUM(sessions.source = ?) > 0
             ORDER BY SUM(sessions.listened_ms) DESC, tracks.track_uri ASC
             LIMIT ?",
        )
        .bind(SOURCE)
        .bind(i64::from(limit))
        .fetch_all(self.pool())
        .await?;
        rows.into_iter().map(|row| Ok(row.try_get("track_uri")?)).collect()
    }

    pub async fn fill_imported_details(&self, tracks: &[TrackSnapshot]) -> Result<usize, DatabaseError> {
        let now = Utc::now().timestamp_millis();
        let mut transaction = self.pool().begin().await?;
        let mut filled = 0;
        for track in tracks {
            if validate_track_snapshot(track).is_err() || track.has_placeholder_title() {
                continue;
            }
            upsert_track_snapshot(&mut transaction, track, now).await?;
            filled += 1;
        }
        transaction.commit().await?;
        Ok(filled)
    }

    async fn own_plays(&self) -> Result<HashMap<String, Vec<(i64, i64)>>, DatabaseError> {
        // written out so the index of own sessions applies
        let rows = sqlx::query(
            "SELECT track_uri, started_at_ms, COALESCE(ended_at_ms, started_at_ms + listened_ms) AS ended_at_ms
             FROM listening_sessions
             WHERE source <> 'spotifyExport' AND track_uri LIKE 'spotify:track:%'",
        )
        .fetch_all(self.pool())
        .await?;
        let mut plays: HashMap<String, Vec<(i64, i64)>> = HashMap::new();
        for row in rows {
            plays
                .entry(row.try_get("track_uri")?)
                .or_default()
                .push((row.try_get("started_at_ms")?, row.try_get("ended_at_ms")?));
        }
        Ok(plays)
    }

    /// None: two artists share the name
    async fn linked_artists(&self) -> Result<HashMap<String, Option<String>>, DatabaseError> {
        let rows = sqlx::query(
            "SELECT DISTINCT creator_name, creator_uri FROM analytics_track_creators WHERE creator_uri IS NOT NULL",
        )
        .fetch_all(self.pool())
        .await?;
        let mut artists: HashMap<String, Option<String>> = HashMap::new();
        for row in rows {
            let name: String = row.try_get("creator_name")?;
            let uri: String = row.try_get("creator_uri")?;
            artists
                .entry(name.trim().to_lowercase())
                .and_modify(|known| {
                    if known.as_deref() != Some(uri.as_str()) {
                        *known = None;
                    }
                })
                .or_insert(Some(uri));
        }
        Ok(artists)
    }

    async fn known_tracks(&self) -> Result<HashSet<String>, DatabaseError> {
        let rows = sqlx::query("SELECT track_uri FROM analytics_tracks").fetch_all(self.pool()).await?;
        rows.into_iter().map(|row| Ok(row.try_get("track_uri")?)).collect()
    }
}

/// The export knows artists by name only. Once the link for a name is known
/// its rows join it, unless two artists share that name.
pub(super) async fn adopt_named_artist(
    transaction: &mut Transaction<'_, Sqlite>,
    uri: &str,
    name: &str,
) -> Result<(), DatabaseError> {
    let by_name = creator_key(None, name);
    let waiting = sqlx::query(
        "SELECT 1 FROM analytics_track_creators
         WHERE creator_key = ? AND track_uri LIKE 'spotify:track:%' LIMIT 1",
    )
    .bind(&by_name)
    .fetch_optional(&mut **transaction)
    .await?;
    if waiting.is_none() {
        return Ok(());
    }
    let namesake = sqlx::query(
        "SELECT 1 FROM analytics_track_creators
         WHERE creator_uri IS NOT NULL AND creator_uri <> ? AND creator_name = ? COLLATE NOCASE LIMIT 1",
    )
    .bind(uri)
    .bind(name)
    .fetch_optional(&mut **transaction)
    .await?;
    if namesake.is_some() {
        return Ok(());
    }
    sqlx::query(
        "UPDATE OR IGNORE analytics_track_creators SET creator_key = ?, creator_uri = ?
         WHERE creator_key = ? AND track_uri LIKE 'spotify:track:%'",
    )
    .bind(uri)
    .bind(uri)
    .bind(&by_name)
    .execute(&mut **transaction)
    .await?;
    Ok(())
}

async fn insert_new_tracks(
    transaction: &mut Transaction<'_, Sqlite>,
    rows: &[&ExportPlay],
    known_tracks: &mut HashSet<String>,
    artists: &HashMap<String, Option<String>>,
    now: i64,
) -> Result<(), DatabaseError> {
    let fresh: Vec<&ExportPlay> =
        rows.iter().copied().filter(|play| known_tracks.insert(play.track_uri.clone())).collect();
    if fresh.is_empty() {
        return Ok(());
    }
    let mut tracks = QueryBuilder::<Sqlite>::new(
        "INSERT OR IGNORE INTO analytics_tracks(track_uri, item_type, title, album_name, last_seen_at_ms) ",
    );
    tracks.push_values(&fresh, |mut row, play| {
        row.push_bind(play.track_uri.as_str())
            .push_bind("track")
            .push_bind(play.title.as_deref().unwrap_or(UNKNOWN_TITLE))
            .push_bind(play.album.as_deref())
            .push_bind(now);
    });
    tracks.build().execute(&mut **transaction).await?;

    let named: Vec<(&ExportPlay, &str)> =
        fresh.iter().filter_map(|play| Some((*play, play.artist.as_deref()?))).collect();
    if named.is_empty() {
        return Ok(());
    }
    // a song that turned up meanwhile has its place 0 taken and is skipped
    let mut creators = QueryBuilder::<Sqlite>::new(
        "INSERT OR IGNORE INTO analytics_track_creators(track_uri, creator_key, creator_uri, creator_name, ordinal) ",
    );
    creators.push_values(named, |mut row, (play, name)| {
        let uri = artists.get(&name.to_lowercase()).cloned().flatten();
        row.push_bind(play.track_uri.as_str())
            .push_bind(creator_key(uri.as_deref(), name))
            .push_bind(uri)
            .push_bind(name)
            .push_bind(0_i64);
    });
    creators.build().execute(&mut **transaction).await?;
    Ok(())
}

async fn insert_sessions(
    transaction: &mut Transaction<'_, Sqlite>,
    rows: &[&ExportPlay],
    now: i64,
) -> Result<u64, DatabaseError> {
    let mut sessions = QueryBuilder::<Sqlite>::new(
        "INSERT OR IGNORE INTO listening_sessions(
            session_id, track_uri, context_type, source, started_at_ms, ended_at_ms,
            listened_ms, qualified_play, completed, end_reason, updated_at_ms) ",
    );
    sessions.push_values(rows, |mut row, play| {
        let qualified = play.played_ms >= QUALIFIED_MS;
        row.push_bind(session_id(play))
            .push_bind(play.track_uri.as_str())
            .push_bind("unknown")
            .push_bind(SOURCE)
            .push_bind(started_at(play))
            .push_bind(play.ended_at_ms)
            .push_bind(i64::try_from(play.played_ms).unwrap_or(i64::MAX))
            .push_bind(qualified)
            .push_bind(qualified && play.end_reason.as_deref() == Some("trackdone"))
            .push_bind(end_reason(play))
            .push_bind(now);
    });
    Ok(sessions.build().execute(&mut **transaction).await?.rows_affected())
}

fn started_at(play: &ExportPlay) -> i64 {
    play.ended_at_ms.saturating_sub(i64::try_from(play.played_ms).unwrap_or(i64::MAX)).max(0)
}

// same row, same id, also in a later export
fn session_id(play: &ExportPlay) -> String {
    let song = play.track_uri.rsplit(':').next().unwrap_or_default();
    format!("export:{}:{song}:{}", play.ended_at_ms, play.played_ms)
}

// the tracker's words, so skips count alike
fn end_reason(play: &ExportPlay) -> Option<&str> {
    match play.end_reason.as_deref() {
        Some("trackdone") => Some("track-ended"),
        Some(reason) if MOVED_ON.contains(&reason) => Some("track-changed"),
        _ if play.skipped => Some("track-changed"),
        other => other,
    }
}

#[cfg(test)]
mod tests;
