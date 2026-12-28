use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};
use sqlx::Row;

use crate::database::{Database, DatabaseError};

const DAY_MS: f64 = 86_400_000.0;
const RECENT_HALF_LIFE_DAYS: f64 = 14.0;
const LASTING_HALF_LIFE_DAYS: f64 = 120.0;
const RECENT_SHARE: f64 = 0.25;
const MAX_ARTISTS: usize = 160;
const MAX_TRACKS: usize = 400;
/// how alike two groups must be to become one
const SAME_DIRECTION: f64 = 0.25;
const MIN_DIRECTION_SHARE: f64 = 0.03;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TasteProfile {
    /// Most heard first.
    pub artists: Vec<TasteArtist>,
    pub directions: Vec<f64>,
    pub tracks: Vec<TasteTrack>,
    /// everyone ever played
    pub heard_artists: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TasteArtist {
    pub uri: String,
    pub name: String,
    pub share: f64,
    pub direction: Option<usize>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TasteTrack {
    pub uri: String,
    pub artist_uri: String,
    pub weight: f64,
}

struct Play {
    at_ms: i64,
    listened_ms: i64,
    track: String,
    context: Option<String>,
    artist: String,
    name: String,
}

impl Database {
    pub async fn taste_profile(&self, now_ms: i64) -> Result<TasteProfile, DatabaseError> {
        let rows = sqlx::query(
            "SELECT sessions.started_at_ms, sessions.listened_ms, sessions.track_uri,
                sessions.context_uri, creators.creator_uri, creators.creator_name
             FROM listening_sessions sessions
             JOIN analytics_track_creators creators
               ON creators.track_uri = sessions.track_uri AND creators.ordinal = 0
             WHERE sessions.qualified_play <> 0 AND creators.creator_uri LIKE 'spotify:artist:%'",
        )
        .fetch_all(self.pool())
        .await?;
        let mut plays = Vec::with_capacity(rows.len());
        for row in rows {
            plays.push(Play {
                at_ms: row.try_get("started_at_ms")?,
                listened_ms: row.try_get("listened_ms")?,
                track: row.try_get("track_uri")?,
                context: row.try_get("context_uri")?,
                artist: row.try_get("creator_uri")?,
                name: row.try_get("creator_name")?,
            });
        }
        Ok(profile(&plays, now_ms))
    }

    pub async fn heard_albums(&self) -> Result<HashSet<String>, DatabaseError> {
        let uris: Vec<String> = sqlx::query_scalar(
            "SELECT DISTINCT tracks.album_uri FROM analytics_tracks tracks
             JOIN listening_sessions sessions ON sessions.track_uri = tracks.track_uri
             WHERE sessions.qualified_play <> 0 AND tracks.album_uri IS NOT NULL",
        )
        .fetch_all(self.pool())
        .await?;
        Ok(uris.into_iter().collect())
    }
}

#[derive(Default)]
struct Heard<'a> {
    name: &'a str,
    recent: f64,
    lasting: f64,
}

fn profile(plays: &[Play], now_ms: i64) -> TasteProfile {
    let mut heard: HashMap<&str, Heard> = HashMap::new();
    let mut tracks: HashMap<(&str, &str), f64> = HashMap::new();
    for play in plays {
        let days = (now_ms - play.at_ms).max(0) as f64 / DAY_MS;
        let listened = play.listened_ms.max(0) as f64;
        let lasting = listened * 0.5_f64.powf(days / LASTING_HALF_LIFE_DAYS);
        let entry = heard.entry(&play.artist).or_default();
        entry.name = &play.name;
        entry.recent += listened * 0.5_f64.powf(days / RECENT_HALF_LIFE_DAYS);
        entry.lasting += lasting;
        *tracks.entry((&play.track, &play.artist)).or_default() += lasting;
    }
    let recent: f64 = heard.values().map(|artist| artist.recent).sum();
    let lasting: f64 = heard.values().map(|artist| artist.lasting).sum();
    let part = |value: f64, total: f64| if total > 0.0 { value / total } else { 0.0 };
    let heard_artists = heard.keys().map(|uri| (*uri).to_owned()).collect();
    let mut artists: Vec<TasteArtist> = heard
        .into_iter()
        .map(|(uri, artist)| TasteArtist {
            uri: uri.to_owned(),
            name: artist.name.to_owned(),
            share: RECENT_SHARE * part(artist.recent, recent) + (1.0 - RECENT_SHARE) * part(artist.lasting, lasting),
            direction: None,
        })
        .filter(|artist| artist.share > 0.0)
        .collect();
    artists.sort_by(|a, b| b.share.total_cmp(&a.share).then(a.uri.cmp(&b.uri)));
    artists.truncate(MAX_ARTISTS);
    let directions = assign_directions(&mut artists, plays);

    let kept: HashSet<&str> = artists.iter().map(|artist| artist.uri.as_str()).collect();
    let mut tracks: Vec<TasteTrack> = tracks
        .into_iter()
        .filter(|((uri, artist), _)| kept.contains(artist) && uri.starts_with("spotify:track:"))
        .map(|((uri, artist), weight)| TasteTrack { uri: uri.to_owned(), artist_uri: artist.to_owned(), weight })
        .collect();
    tracks.sort_by(|a, b| b.weight.total_cmp(&a.weight).then(a.uri.cmp(&b.uri)));
    tracks.truncate(MAX_TRACKS);
    TasteProfile { artists, directions, tracks, heard_artists }
}

/// same playlists and albums = same direction
fn assign_directions(artists: &mut [TasteArtist], plays: &[Play]) -> Vec<f64> {
    let index: HashMap<&str, usize> = artists.iter().enumerate().map(|(index, artist)| (artist.uri.as_str(), index)).collect();
    let mut contexts: Vec<HashMap<&str, f64>> = vec![HashMap::new(); artists.len()];
    for play in plays {
        let (Some(&artist), Some(context)) = (index.get(play.artist.as_str()), play.context.as_deref()) else { continue };
        if context.starts_with("spotify:playlist:") || context.starts_with("spotify:album:") {
            *contexts[artist].entry(context).or_default() += 1.0;
        }
    }
    let mut spread: HashMap<&str, f64> = HashMap::new();
    for context in contexts.iter().flat_map(HashMap::keys) {
        *spread.entry(context).or_default() += 1.0;
    }
    let vectors: Vec<HashMap<&str, f64>> = contexts
        .iter()
        .map(|counts| {
            let raw: HashMap<&str, f64> = counts
                .iter()
                .map(|(context, count)| (*context, count.sqrt() * (1.0 + artists.len() as f64 / spread[context]).ln()))
                .collect();
            let length = raw.values().map(|value| value * value).sum::<f64>().sqrt().max(f64::MIN_POSITIVE);
            raw.into_iter().map(|(context, value)| (context, value / length)).collect()
        })
        .collect();

    let mut directions: Vec<(f64, Vec<usize>)> = grouped(&vectors)
        .into_iter()
        .map(|members| (members.iter().map(|&member| artists[member].share).sum::<f64>(), members))
        .collect();
    let total: f64 = artists.iter().map(|artist| artist.share).sum();
    directions.retain(|(share, _)| *share >= MIN_DIRECTION_SHARE * total);
    directions.sort_by(|a, b| b.0.total_cmp(&a.0));
    for (number, (_, members)) in directions.iter().enumerate() {
        for &member in members {
            artists[member].direction = Some(number);
        }
    }
    directions.into_iter().map(|(share, _)| share / total).collect()
}

/// Average-linkage clustering on cosine similarity.
fn grouped(vectors: &[HashMap<&str, f64>]) -> Vec<Vec<usize>> {
    let alike = |a: usize, b: usize| -> f64 {
        vectors[a].iter().filter_map(|(context, value)| vectors[b].get(context).map(|other| value * other)).sum()
    };
    let mut groups: Vec<Vec<usize>> = (0..vectors.len()).map(|index| vec![index]).collect();
    let mut close: Vec<Vec<f64>> = (0..vectors.len()).map(|a| (0..vectors.len()).map(|b| alike(a, b)).collect()).collect();
    loop {
        let mut best = (SAME_DIRECTION, None);
        for a in 0..groups.len() {
            for b in a + 1..groups.len() {
                if close[a][b] > best.0 {
                    best = (close[a][b], Some((a, b)));
                }
            }
        }
        let Some((a, b)) = best.1 else { return groups };
        let (left, right) = (groups[a].len() as f64, groups[b].len() as f64);
        for other in 0..groups.len() {
            let merged = (close[a][other] * left + close[b][other] * right) / (left + right);
            close[a][other] = merged;
            close[other][a] = merged;
        }
        let moved = groups.swap_remove(b);
        groups[a].extend(moved);
        close.swap_remove(b);
        for row in &mut close {
            row.swap_remove(b);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn play(artist: &str, context: &str, days_ago: i64) -> Play {
        Play {
            at_ms: -days_ago * DAY_MS as i64,
            listened_ms: 180_000,
            track: format!("spotify:track:{artist}"),
            context: Some(format!("spotify:playlist:{context}")),
            artist: format!("spotify:artist:{artist}"),
            name: artist.to_owned(),
        }
    }

    #[test]
    fn splits_listening_into_directions_by_share() {
        let mut plays = Vec::new();
        for day in 0..20 {
            plays.extend([play("rap1", "rap", day), play("rap2", "rap", day), play("rap3", "rap", day)]);
        }
        for day in 0..5 {
            plays.extend([play("bach", "klassik", day), play("mozart", "klassik", day)]);
        }
        let taste = profile(&plays, 0);
        assert_eq!(taste.directions.len(), 2);
        assert!(taste.directions[0] > 0.7 && taste.directions[1] < 0.3);
        let of = |name: &str| taste.artists.iter().find(|artist| artist.name == name).unwrap().direction;
        assert_eq!(of("rap1"), of("rap3"));
        assert_eq!((of("bach"), of("mozart")), (Some(1), Some(1)));
    }

    #[test]
    fn old_listening_fades() {
        let taste = profile(&[play("alt", "a", 400), play("neu", "b", 1)], 0);
        assert_eq!(taste.artists[0].name, "neu");
        assert!(taste.artists[0].share > 0.9);
    }
}
