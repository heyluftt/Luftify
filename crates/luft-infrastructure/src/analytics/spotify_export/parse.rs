//! Reads one file of Spotify's "Extended streaming history".
use chrono::DateTime;
use serde::{Deserialize, Deserializer};
use serde_json::Value;

// shorter: a click through the queue
const MIN_PLAYED_MS: f64 = 1_000.0;
const MAX_PLAYED_MS: f64 = 86_400_000.0;
/// 1 January 2006, before Spotify existed.
const EARLIEST_MS: i64 = 1_136_073_600_000;
const MAX_TITLE: usize = 1_024;
const MAX_NAME: usize = 512;
const MAX_REASON: usize = 40;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ExportPlay {
    pub ended_at_ms: i64,
    pub played_ms: u64,
    pub track_uri: String,
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    /// Spotify's `reason_end`, lower case.
    pub end_reason: Option<String>,
    pub skipped: bool,
}

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct ExportFile {
    pub plays: Vec<ExportPlay>,
    /// podcasts, private sessions, clicks, rows without song or time
    pub ignored: u64,
    /// the short account export, no song links
    pub basic: bool,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct Row {
    #[serde(deserialize_with = "text")]
    ts: Option<String>,
    #[serde(deserialize_with = "number")]
    ms_played: Option<f64>,
    #[serde(deserialize_with = "text")]
    master_metadata_track_name: Option<String>,
    #[serde(deserialize_with = "text")]
    master_metadata_album_artist_name: Option<String>,
    #[serde(deserialize_with = "text")]
    master_metadata_album_album_name: Option<String>,
    #[serde(deserialize_with = "text")]
    spotify_track_uri: Option<String>,
    #[serde(deserialize_with = "text")]
    reason_end: Option<String>,
    #[serde(deserialize_with = "flag")]
    skipped: bool,
    #[serde(deserialize_with = "flag")]
    incognito_mode: bool,
    #[serde(rename = "endTime", deserialize_with = "text")]
    end_time: Option<String>,
}

/// `None` when the file is not a streaming history at all.
#[must_use]
pub fn parse_export_file(bytes: &[u8]) -> Option<ExportFile> {
    let bytes = bytes.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(bytes);
    let rows: Vec<Row> = serde_json::from_slice(bytes).ok()?;
    let mut file = ExportFile::default();
    let (mut extended, mut basic) = (0_u64, 0_u64);
    for row in rows {
        if row.ts.is_none() {
            basic += u64::from(row.end_time.is_some());
            continue;
        }
        extended += 1;
        match play_of(row) {
            Some(play) => file.plays.push(play),
            None => file.ignored += 1,
        }
    }
    if extended == 0 {
        if basic == 0 {
            return None;
        }
        file.basic = true;
    }
    Some(file)
}

fn play_of(row: Row) -> Option<ExportPlay> {
    let ended_at_ms = DateTime::parse_from_rfc3339(row.ts?.trim()).ok()?.timestamp_millis();
    let played = row.ms_played.filter(|ms| (MIN_PLAYED_MS..=MAX_PLAYED_MS).contains(ms))?;
    if ended_at_ms < EARLIEST_MS || row.incognito_mode {
        return None;
    }
    let track_uri = row.spotify_track_uri.map(|uri| uri.trim().to_owned()).filter(|uri| is_track_uri(uri))?;
    Some(ExportPlay {
        ended_at_ms,
        played_ms: played as u64,
        track_uri,
        title: tidy(row.master_metadata_track_name, MAX_TITLE),
        artist: tidy(row.master_metadata_album_artist_name, MAX_NAME),
        album: tidy(row.master_metadata_album_album_name, MAX_NAME),
        end_reason: tidy(row.reason_end, MAX_REASON).map(|reason| reason.to_lowercase()),
        skipped: row.skipped,
    })
}

fn is_track_uri(uri: &str) -> bool {
    uri.strip_prefix("spotify:track:")
        .is_some_and(|id| id.len() == 22 && id.bytes().all(|byte| byte.is_ascii_alphanumeric()))
}

fn tidy(value: Option<String>, max_chars: usize) -> Option<String> {
    let value = value?;
    let value = value.trim();
    (!value.is_empty()).then(|| value.chars().take(max_chars).collect())
}

// odd types over the years count as missing
fn text<'de, D: Deserializer<'de>>(deserializer: D) -> Result<Option<String>, D::Error> {
    Ok(match Value::deserialize(deserializer)? {
        Value::String(text) => Some(text),
        _ => None,
    })
}

fn number<'de, D: Deserializer<'de>>(deserializer: D) -> Result<Option<f64>, D::Error> {
    Ok(match Value::deserialize(deserializer)? {
        Value::Number(number) => number.as_f64(),
        Value::String(text) => text.trim().parse().ok(),
        _ => None,
    })
}

fn flag<'de, D: Deserializer<'de>>(deserializer: D) -> Result<bool, D::Error> {
    Ok(match Value::deserialize(deserializer)? {
        Value::Bool(flag) => flag,
        Value::Number(number) => number.as_f64().is_some_and(|number| number != 0.0),
        Value::String(text) => text.eq_ignore_ascii_case("true"),
        _ => false,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const SONG: &str = "spotify:track:4uLU6hMCjMI75M1A2tKUQC";

    fn row(extra: &str) -> String {
        format!(
            r#"{{"ts":"2021-03-05T17:22:11Z","ms_played":215000,
                "master_metadata_track_name":" Song ","master_metadata_album_artist_name":"Artist",
                "master_metadata_album_album_name":"Album","spotify_track_uri":"{SONG}",
                "reason_end":"TrackDone","skipped":null,"incognito_mode":false{extra}}}"#
        )
    }

    #[test]
    fn reads_songs_and_leaves_the_rest_out() {
        let json = format!(
            r#"[{},
                {{"ts":"2021-03-05T18:00:00Z","ms_played":900000,"spotify_track_uri":null,"spotify_episode_uri":"spotify:episode:x"}},
                {{"ts":"2021-03-05T18:10:00Z","ms_played":400,"spotify_track_uri":"{SONG}"}},
                {{"ts":"2021-03-05T18:20:00Z","ms_played":60000,"spotify_track_uri":"{SONG}","incognito_mode":true}},
                {{"ts":"gestern","ms_played":60000,"spotify_track_uri":"{SONG}"}},
                {{"ts":"1999-01-01T00:00:00Z","ms_played":60000,"spotify_track_uri":"{SONG}"}},
                {{"ts":"2021-03-05T18:30:00Z","ms_played":"61000","spotify_track_uri":"{SONG}","skipped":1,"master_metadata_track_name":7}}]"#,
            row("")
        );
        let file = parse_export_file(json.as_bytes()).unwrap();
        assert!(!file.basic);
        assert_eq!(file.ignored, 5);
        assert_eq!(file.plays.len(), 2);
        let play = &file.plays[0];
        assert_eq!(play.ended_at_ms, 1_614_964_931_000);
        assert_eq!(play.played_ms, 215_000);
        assert_eq!(play.title.as_deref(), Some("Song"));
        assert_eq!(play.end_reason.as_deref(), Some("trackdone"));
        assert!(!play.skipped);
        assert_eq!(file.plays[1].played_ms, 61_000);
        assert_eq!(file.plays[1].title, None);
        assert!(file.plays[1].skipped);
    }

    #[test]
    fn tells_the_short_export_and_foreign_files_apart() {
        let basic = br#"[{"endTime":"2023-01-05 14:23","artistName":"A","trackName":"T","msPlayed":1000}]"#;
        assert!(parse_export_file(basic).unwrap().basic);
        assert_eq!(parse_export_file(br#"{"playlists":[]}"#), None);
        assert_eq!(parse_export_file(br#"[{"searchTime":"2023"}]"#), None);
        assert_eq!(parse_export_file(b"[]"), None);
        let with_mark = format!("\u{feff}[{}]", row(""));
        assert_eq!(parse_export_file(with_mark.as_bytes()).unwrap().plays.len(), 1);
    }
}
