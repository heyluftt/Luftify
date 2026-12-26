//! Listening time, songs and day streaks for the achievements, and the
//! recent tracks, which survive a restart.
use std::collections::{HashMap, VecDeque};

use luft_listen_together::{
    server_now_ms,
    social::{ListeningStats, MAX_RECENT_TRACKS, RecentTrack, SocialOptions},
};
use sqlx::{Row, SqlitePool, sqlite::SqliteRow};

use super::{ApiResult, Store};

const DAY_MS: i64 = 24 * 60 * 60_000;
// meldungen kommen alle 12 s
const GAP_MS: i64 = 40_000;
const COUNT_SONG_AFTER_MS: i64 = 30_000;
const WRITE_EVERY_MS: i64 = 60_000;
// so lange darf eine pause sein, ohne den marathon zu beenden
const BREAK_MS: i64 = 5 * 60_000;
pub(super) const RECENT_TTL_MS: i64 = 7 * DAY_MS;

#[derive(Default)]
pub(super) struct ListenClock {
    last_at: i64,
    uri: String,
    song_ms: i64,
    counted: bool,
    unwritten_ms: i64,
    run_ms: i64,
}

pub(super) fn stats(row: &SqliteRow) -> ListeningStats {
    let today = server_now_ms() / DAY_MS;
    let day: Option<i64> = row.try_get("listen_day").unwrap_or_default();
    let streak: i64 = row.try_get("listen_streak").unwrap_or_default();
    ListeningStats {
        listen_ms: row.try_get("listen_ms").unwrap_or_default(),
        tracks: row.try_get::<i64, _>("tracks_heard").unwrap_or_default().max(0) as u32,
        streak: if day.is_some_and(|day| day >= today - 1) { streak.max(0) as u32 } else { 0 },
    }
}

// die app meldet einen song manchmal, bevor sie seinen titel kennt
fn unnamed(track: &luft_listen_together::TrackRef) -> bool {
    track.title.as_deref().is_some_and(|title| title.starts_with("Titel wird geladen") || title == "Unbekannter Titel")
}

// spotify führt manche songs unter zwei adressen
fn same_song(one: &luft_listen_together::TrackRef, other: &luft_listen_together::TrackRef) -> bool {
    one.uri == other.uri
        || one.title.as_deref().is_some_and(|title| {
            other.title.as_deref().is_some_and(|theirs| theirs.eq_ignore_ascii_case(title)) && one.artists == other.artists
        })
}

pub(super) async fn load_recent(pool: &SqlitePool) -> Result<HashMap<String, VecDeque<RecentTrack>>, sqlx::Error> {
    let rows = sqlx::query("SELECT profile_id, track, played_at FROM recent_tracks ORDER BY played_at DESC").fetch_all(pool).await?;
    let mut recent: HashMap<String, VecDeque<RecentTrack>> = HashMap::new();
    for row in rows {
        let Ok(track) = serde_json::from_str(row.get("track")) else { continue };
        let tracks = recent.entry(row.get("profile_id")).or_default();
        if tracks.len() >= MAX_RECENT_TRACKS || unnamed(&track) || tracks.iter().any(|entry| same_song(&entry.track, &track)) { continue; }
        tracks.push_back(RecentTrack { track, played_at_ms: row.get("played_at") });
    }
    Ok(recent)
}

impl Store {
    /// `uri` is the song the shown device plays right now, if any.
    pub(super) async fn count_listening(&self, me: &str, uri: Option<&str>) -> ApiResult<()> {
        let now = server_now_ms();
        let mut clocks = self.clocks.lock().await;
        let Some(uri) = uri else {
            let Some(clock) = clocks.get_mut(me) else { return Ok(()) };
            let rest = std::mem::take(&mut clock.unwritten_ms);
            clock.uri.clear();
            if now - clock.last_at > BREAK_MS { clocks.remove(me); }
            drop(clocks);
            return if rest > 0 { self.write_listening(me, rest, 0, now).await } else { Ok(()) };
        };
        let clock = clocks.entry(me.to_owned()).or_insert_with(|| ListenClock { last_at: now, ..Default::default() });
        let gap = now - clock.last_at;
        let step = if !clock.uri.is_empty() && (0..=GAP_MS).contains(&gap) { gap } else { 0 };
        if gap > BREAK_MS { clock.run_ms = 0; }
        clock.run_ms += step;
        clock.last_at = now;
        if clock.uri != uri {
            clock.uri = uri.to_owned();
            clock.song_ms = 0;
            clock.counted = false;
        }
        clock.song_ms += step;
        clock.unwritten_ms += step;
        let song = !clock.counted && clock.song_ms >= COUNT_SONG_AFTER_MS;
        clock.counted |= song;
        if !song && clock.unwritten_ms < WRITE_EVERY_MS {
            return Ok(());
        }
        let ms = std::mem::take(&mut clock.unwritten_ms);
        let run = clock.run_ms;
        drop(clocks);
        self.write_run(me, run).await?;
        self.write_listening(me, ms, u32::from(song), now).await
    }

    pub(super) async fn write_run(&self, me: &str, ms: i64) -> ApiResult<()> {
        sqlx::query("UPDATE profiles SET longest_ms = ? WHERE id = ? AND longest_ms < ?").bind(ms).bind(me).bind(ms).execute(&self.pool).await?;
        Ok(())
    }

    /// Raum und Mithören können sich überschneiden
    pub(super) async fn count_shared(&self, me: &str) -> ApiResult<()> {
        let now = server_now_ms();
        let mut clocks = self.shared_clocks.lock().await;
        if clocks.len() > 512 { clocks.retain(|id, (at, _)| id == me || now - *at < BREAK_MS); }
        let (at, unwritten) = clocks.entry(me.to_owned()).or_insert((now, 0));
        let gap = now - *at;
        *at = now;
        if (0..=GAP_MS).contains(&gap) { *unwritten += gap; }
        if *unwritten < WRITE_EVERY_MS { return Ok(()); }
        let ms = std::mem::take(unwritten);
        drop(clocks);
        self.write_shared(me, ms).await
    }

    pub(super) async fn write_shared(&self, me: &str, ms: i64) -> ApiResult<()> {
        sqlx::query("UPDATE profiles SET shared_ms = shared_ms + ? WHERE id = ?").bind(ms).bind(me).execute(&self.pool).await?;
        Ok(())
    }

    pub(super) async fn write_listening(&self, me: &str, ms: i64, songs: u32, now: i64) -> ApiResult<()> {
        let day = now / DAY_MS;
        sqlx::query("UPDATE profiles SET listen_ms = listen_ms + ?, tracks_heard = tracks_heard + ?, \
            listen_streak = CASE WHEN listen_day = ? THEN listen_streak WHEN listen_day = ? THEN listen_streak + 1 ELSE 1 END, \
            listen_day = ? WHERE id = ?")
            .bind(ms).bind(songs).bind(day).bind(day - 1).bind(day).bind(me)
            .execute(&self.pool).await?;
        Ok(())
    }

    pub(super) async fn remember_track(
        &self,
        me: &str,
        options: &SocialOptions,
        value: &luft_listen_together::social::FriendPresence,
    ) -> ApiResult<()> {
        if !options.share_listening {
            return self.forget_recent(me).await;
        }
        if options.presence_mode == luft_listen_together::social::PresenceMode::Invisible {
            return Ok(());
        }
        let Some(track) = value.track.as_ref().filter(|track| value.is_playing && !unnamed(track)) else {
            return Ok(());
        };
        let mut recent = self.recent.lock().await;
        let tracks = recent.entry(me.into()).or_default();
        if tracks.front().is_some_and(|last| same_song(&last.track, track)) {
            return Ok(());
        }
        let now = server_now_ms();
        tracks.retain(|entry| !same_song(&entry.track, track));
        tracks.push_front(RecentTrack { track: track.clone(), played_at_ms: now });
        tracks.truncate(MAX_RECENT_TRACKS);
        let oldest = tracks.back().map_or(now, |entry| entry.played_at_ms);
        drop(recent);
        sqlx::query("INSERT OR REPLACE INTO recent_tracks (profile_id, uri, track, played_at) VALUES(?,?,?,?)")
            .bind(me).bind(&track.uri).bind(serde_json::to_string(track).unwrap_or_default()).bind(now)
            .execute(&self.pool).await?;
        sqlx::query("DELETE FROM recent_tracks WHERE profile_id = ? AND played_at < ?").bind(me).bind(oldest).execute(&self.pool).await?;
        Ok(())
    }

    pub(super) async fn forget_recent(&self, me: &str) -> ApiResult<()> {
        if self.recent.lock().await.remove(me).is_some() {
            sqlx::query("DELETE FROM recent_tracks WHERE profile_id = ?").bind(me).execute(&self.pool).await?;
        }
        Ok(())
    }

    pub(super) async fn forget_old_recent(&self, now: i64) -> ApiResult<()> {
        self.recent.lock().await.retain(|_, tracks| {
            tracks.retain(|entry| now - entry.played_at_ms < RECENT_TTL_MS);
            !tracks.is_empty()
        });
        sqlx::query("DELETE FROM recent_tracks WHERE played_at < ?").bind(now - RECENT_TTL_MS).execute(&self.pool).await?;
        Ok(())
    }
}
