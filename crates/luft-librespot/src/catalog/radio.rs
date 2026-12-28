use std::time::Duration;

use librespot::core::{Session, SpotifyUri};
use serde_json::Value;
use tracing::info;

pub(crate) async fn radio_playlist(session: &Session, seed: &str) -> Option<String> {
    let uri = SpotifyUri::from_uri(seed).ok()?;
    let answer = tokio::time::timeout(Duration::from_secs(8), session.spclient().get_radio_for_track(&uri)).await;
    let bytes = match answer {
        Ok(Ok(bytes)) => bytes,
        Ok(Err(error)) => {
            info!(adapter = "librespot", phase = "radio", error = %error, "no radio for this seed");
            return None;
        }
        Err(_) => return None,
    };
    playlist_uri(&serde_json::from_slice(&bytes).ok()?)
}

fn playlist_uri(answer: &Value) -> Option<String> {
    answer.get("mediaItems")?.as_array()?.iter()
        .filter_map(|item| item.get("uri").and_then(Value::as_str))
        .find(|uri| uri.starts_with("spotify:playlist:"))
        .map(str::to_owned)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_playlist_of_a_radio_answer() {
        let answer = serde_json::json!({ "total": 1, "mediaItems": [{ "uri": "spotify:playlist:37i9dQZF1E8" }] });
        assert_eq!(playlist_uri(&answer).as_deref(), Some("spotify:playlist:37i9dQZF1E8"));
        assert_eq!(playlist_uri(&serde_json::json!({ "mediaItems": [] })), None);
    }
}
