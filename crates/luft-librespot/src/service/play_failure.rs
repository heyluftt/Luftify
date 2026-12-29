use tokio::sync::broadcast;

use super::*;

const SAME_REASON: Duration = Duration::from_secs(5);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PlayFailReason {
    Key,
    // player never reacted
    Load,
    Unavailable,
    Network,
    NoOutput,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayFailure {
    pub reason: PlayFailReason,
    pub track_uri: String,
}

pub(super) struct PlayFailures {
    tx: broadcast::Sender<PlayFailure>,
    last: std::sync::Mutex<Option<(PlayFailReason, Instant)>>,
}

impl Default for PlayFailures {
    fn default() -> Self {
        Self { tx: broadcast::channel(16).0, last: std::sync::Mutex::default() }
    }
}

impl PlayFailures {
    pub(super) fn just_told(&self, reason: PlayFailReason) -> bool {
        let last = self.last.lock().ok().and_then(|last| *last);
        last.is_some_and(|(known, at)| known == reason && at.elapsed() < SAME_REASON)
    }

    pub(super) fn report(&self, reason: PlayFailReason, uri: &str) {
        // one per click already
        if reason != PlayFailReason::NoOutput && self.just_told(reason) {
            return;
        }
        let Ok(mut last) = self.last.lock() else { return };
        *last = Some((reason, Instant::now()));
        drop(last);
        warn!(adapter = "librespot", phase = "play-failed", ?reason, track_uri = uri_tail(uri), "song given up");
        let _ = self.tx.send(PlayFailure { reason, track_uri: uri.to_owned() });
    }
}

impl LibrespotService {
    #[must_use]
    pub fn subscribe_play_failures(&self) -> broadcast::Receiver<PlayFailure> {
        self.shared.play_failures.tx.subscribe()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SONG: &str = "spotify:track:3n3Ppam7vgaVa1iaRUc9Lp";
    const NEXT: &str = "spotify:track:4cOdK2wGLETKBW3PvgPWqT";

    async fn loading(service: &LibrespotService, request_id: u64) {
        let mut state = service.shared.playback.write().await;
        state.current_item = Some(loading_item(NEXT));
        let generation = begin_expected_track(&mut state, SONG);
        state.sent_player_loads.push_back(PlayerLoadIntent { generation, uri: SONG.into() });
        register_player_request(&mut state, request_id);
    }

    async fn unavailable(service: &LibrespotService, request_id: u64, transient: bool) {
        let session = Session::new(SessionConfig::default(), None);
        let epoch = service.shared.session_epoch.load(Ordering::SeqCst);
        let event = PlayerEvent::Unavailable {
            play_request_id: request_id,
            track_id: SpotifyUri::from_uri(SONG).unwrap(),
            transient,
        };
        apply_player_event(&service.shared, &session, event, epoch, Instant::now()).await;
    }

    #[tokio::test]
    async fn a_song_nobody_answered_for_is_tried_again_and_then_kept_with_a_reason() {
        let service = LibrespotService::new(PathBuf::from("play-failure-network-test"));
        let mut failures = service.subscribe_play_failures();
        loading(&service, 7).await;
        unavailable(&service, 7, true).await;
        {
            let mut state = service.shared.playback.write().await;
            assert_eq!(state.expected_track_uri.as_deref(), Some(SONG));
            assert!(state.is_playing && failures.try_recv().is_err());
            let generation = state.play_generation;
            state.sent_player_loads.push_back(PlayerLoadIntent { generation, uri: SONG.into() });
            register_player_request(&mut state, 8);
        }
        unavailable(&service, 8, true).await;
        let state = service.shared.playback.read().await;
        assert!(!state.is_playing && state.pending_auto_advance.is_none());
        assert_eq!(state.current_item.as_ref().unwrap().uri, SONG);
        assert!(recovery_load::still_wants_playback(&state));
        assert_eq!(failures.try_recv().unwrap().reason, PlayFailReason::Network);
    }

    #[tokio::test]
    async fn an_unavailable_song_is_named_when_picked_but_not_when_it_came_up_by_itself() {
        let service = LibrespotService::new(PathBuf::from("play-failure-unavailable-test"));
        let mut failures = service.subscribe_play_failures();
        service.shared.playback.write().await.came_up_by_itself = true;
        loading(&service, 7).await;
        unavailable(&service, 7, false).await;
        assert!(failures.try_recv().is_err());
        assert!(service.shared.playback.read().await.pending_auto_advance.is_some());

        reserve_load_intent(&service.shared).await;
        loading(&service, 8).await;
        unavailable(&service, 8, false).await;
        assert_eq!(
            failures.try_recv().unwrap(),
            PlayFailure { reason: PlayFailReason::Unavailable, track_uri: SONG.into() }
        );
    }

    #[tokio::test]
    async fn a_song_paused_while_loading_stays_paused_when_it_fails() {
        let service = LibrespotService::new(PathBuf::from("play-failure-paused-test"));
        let mut failures = service.subscribe_play_failures();
        loading(&service, 7).await;
        {
            let mut state = service.shared.playback.write().await;
            state.paused_load = Some(state.play_generation);
        }
        unavailable(&service, 7, true).await;
        let state = service.shared.playback.read().await;
        assert!(!state.is_playing && state.expected_track_uri.is_none());
        assert!(state.pending_next_load.is_none() && state.pending_auto_advance.is_none());
        assert_eq!(state.current_item.as_ref().unwrap().uri, SONG);
        assert!(!recovery_load::still_wants_playback(&state));
        assert!(failures.try_recv().is_err());
    }

    #[test]
    fn the_same_reason_in_a_row_is_one_message() {
        let failures = PlayFailures::default();
        let mut received = failures.tx.subscribe();
        failures.report(PlayFailReason::Key, SONG);
        failures.report(PlayFailReason::Key, NEXT);
        failures.report(PlayFailReason::Network, NEXT);
        assert_eq!(received.try_recv().unwrap().track_uri, SONG);
        assert_eq!(received.try_recv().unwrap().reason, PlayFailReason::Network);
        assert!(received.try_recv().is_err());
    }
}
