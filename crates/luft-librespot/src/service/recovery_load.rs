use super::*;

const CHECKS: [Duration; 3] = [
    Duration::from_secs(3),
    Duration::from_secs(5),
    Duration::from_secs(8),
];

const RESUME_WINDOW: Duration = Duration::from_secs(600);

#[derive(Debug, Clone, Copy)]
pub(super) struct GaveUp {
    intent: u64,
    at: Instant,
}

// paused by us, not by the listener
pub(super) fn still_wants_playback(snapshot: &PlaybackSnapshot) -> bool {
    snapshot.gave_up_load.is_some_and(|gave_up| {
        gave_up.intent == snapshot.load_intent_epoch && gave_up.at.elapsed() < RESUME_WINDOW
    })
}

pub(super) struct LoadWatch {
    uri: String,
    generation: u64,
    intent: u64,
    session_epoch: u64,
    started_at: Option<Instant>,
    pub(super) position_ms: u32,
}

impl LoadWatch {
    pub(super) fn new(
        shared: &Shared,
        snapshot: &PlaybackSnapshot,
        uri: &str,
        generation: u64,
        position_ms: u32,
    ) -> Self {
        Self {
            uri: uri.to_owned(),
            generation,
            intent: snapshot.load_intent_epoch,
            session_epoch: shared.session_epoch.load(Ordering::SeqCst),
            started_at: snapshot.expected_started_at,
            position_ms,
        }
    }

    pub(super) fn is_pending(&self, shared: &Shared, snapshot: &PlaybackSnapshot) -> bool {
        self.session_epoch == shared.session_epoch.load(Ordering::SeqCst)
            && self.intent == snapshot.load_intent_epoch
            && self.started_at == snapshot.expected_started_at
            && expected_load_is_current(snapshot, self.generation, &self.uri)
            && snapshot.expected_player_request_id.is_none()
            && snapshot.is_playing
            && !snapshot.handoff_hold
    }
}

pub(super) fn park_lost_load(snapshot: &mut PlaybackSnapshot, uri: &str, position_ms: u32) {
    let item = effective_cursor_item(snapshot);
    clear_expected_track(snapshot);
    cancel_pending_next_load(snapshot);
    snapshot.sent_player_loads.clear();
    snapshot.current_player_request_id = None;
    snapshot.current_player_reported_uri = None;
    snapshot.player_item_candidate = None;
    snapshot.pending_seek = None;
    apply_confirmed_player_state(snapshot, uri, item, false, false, position_ms);
}

pub(super) fn give_up_load(snapshot: &mut PlaybackSnapshot, uri: &str, position_ms: u32) {
    park_lost_load(snapshot, uri, position_ms);
    snapshot.gave_up_load = Some(GaveUp { intent: snapshot.load_intent_epoch, at: Instant::now() });
}

// silently dropped Spirc loads
pub(super) fn watch_load(shared: Arc<Shared>, watch: LoadWatch) {
    tokio::spawn(async move {
        for (attempt, wait) in CHECKS.iter().enumerate() {
            tokio::time::sleep(*wait).await;
            if attempt + 1 == CHECKS.len() {
                finish_lost_load(&shared, &watch).await;
                return;
            }
            if !watch.is_pending(&shared, &*shared.playback.read().await) {
                return;
            }
            warn!(
                adapter = "librespot",
                phase = "load-watch",
                attempt = attempt + 1,
                track_uri = uri_tail(&watch.uri),
                generation = watch.generation,
                "load was not picked up, sending again"
            );
            match dispatch_expected_track_load(&shared, &watch.uri, watch.generation, Some(&watch)).await {
                Ok(true) => {}
                Ok(false) => return,
                Err(error) => warn!(error = %error, adapter = "librespot", phase = "load-watch", "load could not be sent again"),
            }
        }
    });
}

async fn finish_lost_load(shared: &Shared, watch: &LoadWatch) {
    let _load_guard = shared.load_gate.lock().await;
    let session = shared.session.lock().await;
    let mut snapshot = shared.playback.write().await;
    let lost = session.as_ref().is_some_and(|active| active.link == SpircLink::Lost);
    if lost || !watch.is_pending(shared, &snapshot) {
        return;
    }
    if let Some(active) = session.as_ref()
        && let Err(error) = active.pause()
    {
        warn!(error = %error, adapter = "librespot", phase = "load-watch", "pause of lost load failed");
    }
    give_up_load(&mut snapshot, &watch.uri, watch.position_ms);
    log_transition(&snapshot, "load-watch", "gave-up", Some(&watch.uri), None);
    drop(snapshot);
    drop(session);
    shared.play_failures.report(PlayFailReason::Load, &watch.uri);
    notify_playback(shared).await;
}

#[cfg(test)]
mod tests {
    use super::*;

    const SONG: &str = "spotify:track:3q3FAdTIqTixiMyM4O0pKv";
    const OLD: &str = "spotify:track:6UnwGr16MHIQGv504JkbUG";

    fn sent_load() -> (Arc<LibrespotService>, PlaybackSnapshot, LoadWatch) {
        let service = LibrespotService::new(PathBuf::from("missing-load-watch-test-cache"));
        let mut snapshot = PlaybackSnapshot::default();
        snapshot.current_item = Some(loading_item(OLD));
        let generation = begin_expected_track(&mut snapshot, SONG);
        snapshot.sent_player_loads.push_back(PlayerLoadIntent { generation, uri: SONG.into() });
        let watch = LoadWatch::new(&service.shared, &snapshot, SONG, generation, 0);
        (service, snapshot, watch)
    }

    #[test]
    fn a_load_counts_as_lost_until_the_player_reports_it() {
        let (service, mut snapshot, watch) = sent_load();
        assert!(watch.is_pending(&service.shared, &snapshot));
        assert!(register_player_request(&mut snapshot, 7));
        assert!(correlate_player_request(&mut snapshot, 7, SONG));
        assert!(!watch.is_pending(&service.shared, &snapshot));
    }

    #[test]
    fn a_newer_song_or_intent_is_left_alone() {
        let (service, mut snapshot, watch) = sent_load();
        reserve_snapshot_load_intent(&mut snapshot);
        assert!(!watch.is_pending(&service.shared, &snapshot));
        begin_expected_track(&mut snapshot, OLD);
        assert!(!watch.is_pending(&service.shared, &snapshot));
    }

    #[test]
    fn a_paused_or_replaced_session_is_left_alone() {
        let (service, mut snapshot, watch) = sent_load();
        snapshot.is_playing = false;
        assert!(!watch.is_pending(&service.shared, &snapshot));
        snapshot.is_playing = true;
        service.shared.session_epoch.fetch_add(1, Ordering::SeqCst);
        assert!(!watch.is_pending(&service.shared, &snapshot));
    }

    #[test]
    fn a_lost_load_keeps_the_selected_song_ready_to_retry() {
        let (_, mut snapshot, _) = sent_load();
        park_lost_load(&mut snapshot, SONG, 113_702);
        assert!(!snapshot.is_playing);
        assert_eq!(snapshot.position_ms, 113_702);
        assert!(snapshot.expected_track_uri.is_none());
        assert_eq!(snapshot.current_item.as_ref().unwrap().uri, SONG);
        assert!(decide_play_start(&snapshot).should_reload());
    }

    #[test]
    fn giving_up_is_remembered_until_the_listener_does_something() {
        let (_, mut snapshot, _) = sent_load();
        park_lost_load(&mut snapshot, SONG, 0);
        assert!(!still_wants_playback(&snapshot), "a pause parks too");
        snapshot.gave_up_load = Some(GaveUp { intent: snapshot.load_intent_epoch, at: Instant::now() });
        assert!(still_wants_playback(&snapshot));

        let mut paused = PlaybackSnapshot { gave_up_load: snapshot.gave_up_load, ..PlaybackSnapshot::default() };
        cancel_session_recovery(&mut paused);
        assert!(!still_wants_playback(&paused));

        reserve_snapshot_load_intent(&mut snapshot);
        assert!(!still_wants_playback(&snapshot));
    }
}
