use luft_core::MediaItem;
use tauri::State;

use crate::{error::CommandError, state::AppState};

/// Title, artists and cover of one song, for a pasted Spotify link. Only the
/// Librespot session can look it up; without one the link still plays.
#[tauri::command]
pub async fn get_track(uri: String, state: State<'_, AppState>) -> Result<Option<MediaItem>, CommandError> {
    if !is_track_uri(&uri) {
        return Ok(None);
    }
    Ok(state.librespot.resolve_item_metadata(&uri).await)
}

#[tauri::command]
pub async fn open_external_url(url: String) -> Result<(), CommandError> {
    let url = web_url(&url).ok_or_else(|| CommandError::internal("invalid URL"))?;
    crate::browser::open(&url).map_err(|error| CommandError::internal(error.to_string()))
}

fn web_url(url: &str) -> Option<String> {
    let url = tauri::Url::parse(url).ok()?;
    (matches!(url.scheme(), "http" | "https") && url.has_host()).then(|| url.into())
}

fn is_track_uri(uri: &str) -> bool {
    uri.strip_prefix("spotify:track:")
        .is_some_and(|id| id.len() == 22 && id.chars().all(|c| c.is_ascii_alphanumeric()))
}

#[cfg(test)]
mod tests {
    use super::{is_track_uri, web_url};

    #[test]
    fn only_web_addresses_reach_the_browser() {
        assert_eq!(
            web_url("https://open.spotify.com/track/abc?si=1").as_deref(),
            Some("https://open.spotify.com/track/abc?si=1")
        );
        assert!(web_url("file:///C:/Windows/System32/calc.exe").is_none());
        assert!(web_url("javascript:alert(1)").is_none());
        assert!(web_url("C:\\Windows\\System32\\calc.exe").is_none());
        assert!(!web_url("https://example.com/a\" b").unwrap().contains(['"', ' ']));
    }

    #[test]
    fn only_plain_track_uris_are_looked_up() {
        assert!(is_track_uri("spotify:track:4uLU6hMCjMI75M1A2tKUQC"));
        assert!(!is_track_uri("spotify:album:4uLU6hMCjMI75M1A2tKUQC"));
        assert!(!is_track_uri("spotify:track:short"));
        assert!(!is_track_uri("spotify:track:4uLU6hMCjMI75M1A2tKUQ/"));
    }
}
