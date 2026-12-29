use super::*;

const SONG: &str = "spotify:track:3n3Ppam7vgaVa1iaRUc9Lp";
const OLD: &str = "spotify:track:4cOdK2wGLETKBW3PvgPWqT";

fn halted(position_ms: u32) -> [PlayerEvent; 2] {
    let track_id = SpotifyUri::from_uri(SONG).unwrap();
    [
        PlayerEvent::OutputUnavailable { play_request_id: 7, track_id: track_id.clone(), position_ms },
        PlayerEvent::Paused { play_request_id: 7, track_id, position_ms },
    ]
}

#[tokio::test]
async fn a_play_without_a_device_keeps_the_song_and_says_so_once() {
    let service = LibrespotService::new(PathBuf::from("output-missing-test"));
    let session = Session::new(SessionConfig::default(), None);
    let shared = &service.shared;
    let mut failures = service.subscribe_play_failures();
    {
        let mut state = shared.playback.write().await;
        state.current_item = Some(loading_item(OLD));
        let generation = begin_expected_track(&mut state, SONG);
        state.sent_player_loads.push_back(PlayerLoadIntent { generation, uri: SONG.into() });
        register_player_request(&mut state, 7);
    }
    let epoch = shared.session_epoch.load(Ordering::SeqCst);
    // second click, still nothing plugged in
    for _ in 0..2 {
        for event in halted(42_000) {
            apply_player_event(shared, &session, event, epoch, Instant::now()).await;
        }
        let failure = failures.try_recv().unwrap();
        assert_eq!((failure.reason, failure.track_uri.as_str()), (PlayFailReason::NoOutput, SONG));
        assert!(failures.try_recv().is_err());
    }
    let state = shared.playback.read().await;
    assert!(!state.is_playing && state.expected_track_uri.is_none());
    assert_eq!(state.current_item.as_ref().unwrap().uri, SONG);
    assert_eq!(state.position_ms, 42_000);
    assert_eq!(decide_play_start(&state), PlayStartDecision::Resume);
    assert_eq!(serde_json::to_value(PlayFailReason::NoOutput).unwrap(), "noOutput");
}

#[tokio::test]
async fn a_late_report_leaves_the_newer_song_alone() {
    let service = LibrespotService::new(PathBuf::from("output-missing-late-test"));
    let session = Session::new(SessionConfig::default(), None);
    let mut failures = service.subscribe_play_failures();
    {
        let mut state = service.shared.playback.write().await;
        state.current_item = Some(loading_item(OLD));
        state.current_player_request_id = Some(8);
        state.is_playing = true;
    }
    let epoch = service.shared.session_epoch.load(Ordering::SeqCst);
    for event in halted(0) {
        apply_player_event(&service.shared, &session, event, epoch, Instant::now()).await;
    }
    assert!(service.shared.playback.read().await.is_playing);
    assert!(failures.try_recv().is_err());
}

#[tokio::test]
async fn a_room_that_keeps_trying_is_told_once() {
    let service = LibrespotService::new(PathBuf::from("output-missing-room-test"));
    let session = Session::new(SessionConfig::default(), None);
    let mut failures = service.subscribe_play_failures();
    {
        let mut state = service.shared.playback.write().await;
        state.current_item = Some(loading_item(SONG));
        state.current_player_request_id = Some(7);
        state.room_queue_active = true;
    }
    let epoch = service.shared.session_epoch.load(Ordering::SeqCst);
    for _ in 0..3 {
        for event in halted(0) {
            apply_player_event(&service.shared, &session, event, epoch, Instant::now()).await;
        }
    }
    assert_eq!(failures.try_recv().unwrap().reason, PlayFailReason::NoOutput);
    assert!(failures.try_recv().is_err());
}

#[tokio::test]
async fn the_clock_goes_back_to_what_was_heard_after_a_switch() {
    let service = LibrespotService::new(PathBuf::from("output-switch-clock-test"));
    let session = Session::new(SessionConfig::default(), None);
    {
        let mut state = service.shared.playback.write().await;
        state.current_item = Some(loading_item(SONG));
        state.clock_track_uri = Some(SONG.into());
        state.current_player_request_id = Some(7);
        state.is_playing = true;
        state.audio_started = true;
        // ran on for 3 s without sound
        state.position_ms = 45_000;
        state.position_updated_at = Instant::now();
    }
    let epoch = service.shared.session_epoch.load(Ordering::SeqCst);
    let event = PlayerEvent::PositionCorrection {
        play_request_id: 7,
        track_id: SpotifyUri::from_uri(SONG).unwrap(),
        position_ms: 42_000,
    };
    apply_player_event(&service.shared, &session, event, epoch, Instant::now()).await;
    let position = service.shared.playback.read().await.position_ms;
    assert!((42_000..43_000).contains(&position), "{position}");
}
