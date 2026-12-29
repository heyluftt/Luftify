use std::collections::HashSet;

use super::*;

const WARM_MAX: usize = 6;
const SONG_START_WAIT: Duration = Duration::from_secs(30);

fn warm_targets(uris: &[String]) -> Vec<String> {
    let mut seen = HashSet::new();
    uris.iter()
        .filter_map(|uri| canonicalize_item_uri(uri))
        .filter(|uri| uri.starts_with("spotify:track:") && seen.insert(uri.clone()))
        .take(WARM_MAX)
        .collect()
}

impl LibrespotService {
    // files only, no audio keys
    pub async fn warm_audio(&self, uris: &[String]) -> Result<u32, ProviderError> {
        self.wait_until_ready(Duration::from_secs(8)).await?;
        let _one_run = self.shared.warming.lock().await;
        let bitrate = player_config(&*self.shared.player_setup.lock().await).bitrate;
        let started = Instant::now();
        let targets = warm_targets(uris);
        let mut ready = 0;
        for uri in &targets {
            self.wait_for_song_start().await;
            crate::request_budget::background_turn().await;
            let Ok(session) = self.session_clone().await else { break };
            let Ok(track) = SpotifyUri::from_uri(uri) else { continue };
            let song_starting =
                || self.shared.playback.try_read().map_or(true, |state| state.expected_track_uri.is_some());
            if librespot::playback::warm_audio_file(&session, track, bitrate, song_starting).await {
                ready += 1;
            }
        }
        info!(
            adapter = "librespot",
            phase = "warm-audio",
            asked = targets.len(),
            ready,
            elapsed_ms = started.elapsed().as_millis(),
            "songs fetched ahead"
        );
        Ok(ready)
    }

    async fn wait_for_song_start(&self) {
        let deadline = Instant::now() + SONG_START_WAIT;
        while self.shared.playback.read().await.expected_track_uri.is_some() && Instant::now() < deadline {
            tokio::time::sleep(Duration::from_millis(250)).await;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_few_different_songs_are_fetched_ahead() {
        let song = |n: usize| format!("spotify:track:4uLU6hMCjMI75M1A2tKUQ{n}");
        let mut uris = vec![song(0), song(0), "spotify:local:a:b:c:1".to_string()];
        uris.extend((1..9).map(song));
        assert_eq!(warm_targets(&uris), (0..6).map(song).collect::<Vec<_>>());
    }
}
