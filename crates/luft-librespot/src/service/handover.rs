use super::*;

const TIMEOUT: Duration = Duration::from_secs(12);
const RETRY_DELAYS: [Duration; 4] = [
    Duration::from_secs(2),
    Duration::from_secs(5),
    Duration::from_secs(10),
    Duration::from_secs(15),
];
// with no active device spotify hands the last song to the newcomer
pub(super) const OLD_DEVICE_STAYS: Duration = Duration::from_secs(5);

type SpircResult = Result<(), librespot::core::error::Error>;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum SpircLink {
    Owned,
    /// song came from the session before, this Spirc doesnt know it
    Adopted,
    Lost,
}

impl ActiveSession {
    /// the song in the player is now one this Spirc loaded itself
    pub(super) fn own(&mut self) {
        self.link = SpircLink::Owned;
        if let Some(former) = self.former.take() {
            retire(former, OLD_DEVICE_STAYS);
        }
        self.local_volume.forget_sync();
        self.local_volume.sync_again();
    }

    pub(super) fn play(&self) -> SpircResult {
        if self.link == SpircLink::Owned {
            return self.spirc.play();
        }
        self.player.play();
        Ok(())
    }

    pub(super) fn pause(&self) -> SpircResult {
        if self.link == SpircLink::Owned {
            return self.spirc.pause();
        }
        self.player.pause();
        Ok(())
    }

    pub(super) fn toggle(&self, playing: bool) -> SpircResult {
        match (self.link, playing) {
            (SpircLink::Owned, _) => self.spirc.play_pause(),
            (_, true) => self.pause(),
            (_, false) => self.play(),
        }
    }

    pub(super) fn seek(&self, position_ms: u32) -> SpircResult {
        if self.link == SpircLink::Owned {
            return self.spirc.set_position_ms(position_ms);
        }
        self.player.seek(position_ms);
        Ok(())
    }
}

// normally Spirc stops at the end of a song
pub(super) async fn stop_foreign_song(shared: &Shared) {
    if let Some(active) = shared.session.lock().await.as_ref()
        && active.link != SpircLink::Owned
    {
        active.player.stop();
    }
}

// started from the phone
pub(super) async fn own_foreign_load(shared: &Shared) {
    if let Some(active) = shared.session.lock().await.as_mut()
        && active.link == SpircLink::Adopted
    {
        active.own();
    }
}

fn paused_while_loading(snapshot: &PlaybackSnapshot) -> bool {
    snapshot.expected_track_uri.is_some() && snapshot.paused_load == Some(snapshot.play_generation)
}

fn waiting_load(snapshot: &PlaybackSnapshot) -> Option<(String, u64)> {
    if !snapshot.is_playing
        || snapshot.handoff_hold
        || snapshot.audio_started
        || paused_while_loading(snapshot)
    {
        return None;
    }
    snapshot
        .expected_track_uri
        .clone()
        .map(|uri| (uri, snapshot.play_generation))
}

/// keeps the place, forgets the old player request
fn prepare_resend(snapshot: &mut PlaybackSnapshot) {
    let generation = snapshot.play_generation;
    let sent = snapshot.expected_player_request_id.is_some()
        || snapshot.sent_player_loads.iter().any(|load| load.generation == generation);
    let placed = snapshot.pending_seek.is_some_and(|seek| seek.generation == generation);
    if sent && !placed && snapshot.sent_position_ms > 0 {
        snapshot.pending_seek = Some(PendingSeek {
            generation,
            position_ms: u64::from(snapshot.sent_position_ms),
        });
    }
    // outdates the watch of the first try
    snapshot.expected_started_at = Some(Instant::now());
    snapshot.expected_player_request_id = None;
    snapshot.expected_player_baseline_request_id = snapshot.current_player_request_id;
    snapshot.sent_player_loads.clear();
    snapshot.player_item_candidate = None;
}

fn park_paused_load(player: &Player, snapshot: &mut PlaybackSnapshot) {
    let Some(uri) = snapshot.expected_track_uri.clone() else { return };
    if !paused_while_loading(snapshot) || snapshot.audio_started {
        return;
    }
    prepare_resend(snapshot);
    let position_ms = take_pending_seek(snapshot, snapshot.play_generation);
    recovery_load::park_lost_load(snapshot, &uri, position_ms);
    player.stop();
}

/// `true`: the new session asks again
pub(super) async fn key_can_wait(shared: &Shared, uri: &str) -> bool {
    let session = shared.session.lock().await;
    let lost = session
        .as_ref()
        .is_some_and(|active| active.link == SpircLink::Lost || active.session.is_invalid());
    let mut snapshot = shared.playback.write().await;
    if !lost || waiting_load(&snapshot).is_none_or(|(wanted, _)| !same_item_uri(&wanted, uri)) {
        return false;
    }
    prepare_resend(&mut snapshot);
    shared.load_waiting.notify_one();
    true
}

pub(super) fn retire(session: Session, after: Duration) {
    tokio::spawn(async move {
        tokio::time::sleep(after).await;
        let _ = tokio::time::timeout(TIMEOUT, session.spclient().delete_connect_state_request()).await;
        session.dealer().close().await;
    });
}

impl LibrespotService {
    /// `false`: rebuild everything
    pub(super) async fn hand_over(self: &Arc<Self>, epoch: u64) -> bool {
        if !self.mark_lost(epoch).await {
            return true;
        }
        if recovery_load::still_wants_playback(&*self.shared.playback.read().await) {
            return false;
        }
        for attempt in 0.. {
            {
                let _guard = self.shared.connect_lock.lock().await;
                if self.shared.session_epoch.load(Ordering::SeqCst) != epoch {
                    return true;
                }
                match self.try_hand_over(epoch).await {
                    Ok(()) => return true,
                    Err(error) => {
                        warn!(error = %error, attempt, adapter = "librespot", phase = "handover", "new session failed");
                        if !error.transient {
                            break;
                        }
                    }
                }
            }
            if !self.wait_while_playing(RETRY_DELAYS[attempt.min(RETRY_DELAYS.len() - 1)]).await {
                break;
            }
        }
        false
    }

    async fn mark_lost(&self, epoch: u64) -> bool {
        let mut session = self.shared.session.lock().await;
        if self.shared.session_epoch.load(Ordering::SeqCst) != epoch {
            return false;
        }
        let Some(active) = session.as_mut() else {
            return false;
        };
        let old = active.session.clone();
        if active.link == SpircLink::Owned {
            active.former = Some(old);
        } else {
            retire(old, Duration::ZERO);
        }
        active.link = SpircLink::Lost;
        active.volume_sync.abort();
        active.local_volume.forget_sync();
        let mut snapshot = self.shared.playback.write().await;
        park_paused_load(&active.player, &mut snapshot);
        // its Spirc cant send the stop anymore
        if snapshot.pending_auto_advance.is_some() {
            active.player.stop();
        }
        info!(adapter = "librespot", phase = "handover", "session lost, song goes on");
        true
    }

    async fn is_lost(&self) -> bool {
        self.shared
            .session
            .lock()
            .await
            .as_ref()
            .is_some_and(|active| active.link == SpircLink::Lost)
    }

    // player still has the old song
    pub(super) async fn seek_waiting_load(&self, position_ms: u64) -> bool {
        if !self.is_lost().await {
            return false;
        }
        let mut snapshot = self.shared.playback.write().await;
        if snapshot.expected_track_uri.is_none() || snapshot.handoff_hold {
            return false;
        }
        if snapshot.expected_player_request_id.is_some() {
            snapshot.sent_position_ms = u32::try_from(position_ms).unwrap_or(u32::MAX);
            snapshot.pending_seek = None;
            return false;
        }
        let generation = snapshot.play_generation;
        snapshot.pending_seek = Some(PendingSeek { generation, position_ms });
        true
    }

    pub(super) async fn load_waits_for_session(&self) -> bool {
        if !self.is_lost().await {
            return false;
        }
        let snapshot = self.shared.playback.read().await;
        waiting_load(&snapshot).is_some() && snapshot.expected_player_request_id.is_none()
    }

    async fn wait_while_playing(&self, delay: Duration) -> bool {
        let until = tokio::time::Instant::now() + delay;
        loop {
            {
                let snapshot = self.shared.playback.read().await;
                if !snapshot.is_playing || waiting_load(&snapshot).is_some() {
                    return false;
                }
            }
            tokio::select! {
                () = tokio::time::sleep_until(until) => return true,
                () = self.shared.load_waiting.notified() => {}
            }
        }
    }

    async fn try_hand_over(self: &Arc<Self>, epoch: u64) -> Result<(), SessionStartError> {
        let started = Instant::now();
        let (player, mixer) = {
            let session = self.shared.session.lock().await;
            let active = session.as_ref().ok_or("Keine Sitzung zum Übergeben.")?;
            (Arc::clone(&active.player), Arc::clone(&active.local_volume))
        };
        let credentials = open_cache(&self.shared.cache_dir)
            .map_err(|error| error.to_string())?
            .credentials()
            .ok_or("Keine gespeicherte Anmeldung.")?;
        let fresh = self.open_session().await?;
        let volume = mixer.audible_volume();
        let (spirc, task, username) = self
            .connect_spirc(&fresh, credentials, player, Arc::clone(&mixer), volume, TIMEOUT)
            .await?;

        let load = {
            let _load_guard = self.shared.load_gate.lock().await;
            let mut session = self.shared.session.lock().await;
            let active = match session.as_mut() {
                Some(active) if self.shared.session_epoch.load(Ordering::SeqCst) == epoch => active,
                _ => {
                    fresh.shutdown();
                    return Ok(());
                }
            };
            active.player.set_session(fresh.clone());
            active.session = fresh.clone();
            active.spirc = spirc;
            active.link = SpircLink::Adopted;
            let mut snapshot = self.shared.playback.write().await;
            // Spirc set the volume from before the connect
            mixer.request(volume_to_connect(if snapshot.is_muted { 0.0 } else { snapshot.volume }));
            active.volume_sync = spawn_volume_sync(Arc::clone(&self.shared), mixer, epoch);
            park_paused_load(&active.player, &mut snapshot);
            let load = waiting_load(&snapshot);
            if load.is_some() {
                prepare_resend(&mut snapshot);
            }
            load
        };
        spawn_spirc_supervisor(Arc::clone(self), task, fresh, epoch);
        // a login that failed meanwhile left its error there
        if self.shared.status.read().await.phase != LibrespotPhase::Ready {
            self.set_status(LibrespotPhase::Ready, true, username, None).await;
        }
        notify_playback(&self.shared).await;
        info!(
            adapter = "librespot",
            phase = "handover",
            elapsed_ms = started.elapsed().as_millis(),
            resent = load.is_some(),
            "new session took over the running player"
        );
        if let Some((uri, generation)) = load
            && let Err(error) = send_expected_track_load(&self.shared, &uri, generation).await
        {
            warn!(error = %error, adapter = "librespot", phase = "handover", "waiting song could not be loaded");
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SONG: &str = "spotify:track:3q3FAdTIqTixiMyM4O0pKv";

    #[test]
    fn only_a_song_nobody_hears_yet_is_sent_again() {
        let mut snapshot = PlaybackSnapshot::default();
        assert!(waiting_load(&snapshot).is_none());
        let generation = begin_expected_track(&mut snapshot, SONG);
        assert_eq!(waiting_load(&snapshot), Some((SONG.into(), generation)));
        snapshot.handoff_hold = true;
        assert!(waiting_load(&snapshot).is_none(), "restored at startup, not asked for");
        snapshot.handoff_hold = false;
        snapshot.audio_started = true;
        assert!(waiting_load(&snapshot).is_none());
    }

    #[test]
    fn a_resent_song_keeps_its_place() {
        let mut snapshot = PlaybackSnapshot::default();
        let generation = begin_expected_track(&mut snapshot, SONG);
        snapshot.sent_position_ms = 42_000;
        prepare_resend(&mut snapshot);
        assert!(snapshot.pending_seek.is_none(), "that place belonged to an older load");
        snapshot.sent_player_loads.push_back(PlayerLoadIntent { generation, uri: SONG.into() });
        prepare_resend(&mut snapshot);
        assert_eq!(snapshot.pending_seek.as_ref().unwrap().position_ms, 42_000);
    }

    #[test]
    fn a_resent_song_belongs_to_its_new_player_request() {
        let mut snapshot = PlaybackSnapshot::default();
        let generation = begin_expected_track(&mut snapshot, SONG);
        let sent = PlayerLoadIntent { generation, uri: SONG.into() };
        snapshot.sent_player_loads.push_back(sent.clone());
        snapshot.sent_position_ms = 42_000;
        register_player_request(&mut snapshot, 7);
        assert!(correlate_player_request(&mut snapshot, 7, SONG));
        let service = LibrespotService::new(PathBuf::from("missing-handover-test-cache"));
        let watch = recovery_load::LoadWatch::new(&service.shared, &snapshot, SONG, generation, 0);

        prepare_resend(&mut snapshot);
        assert!(!watch.is_pending(&service.shared, &snapshot), "would send it a second time");
        assert_eq!(take_pending_seek(&mut snapshot, generation), 42_000);
        assert!(!accept_unavailable(&mut snapshot, 7, SONG), "late news of the first try");
        snapshot.sent_player_loads.push_back(sent);
        register_player_request(&mut snapshot, 8);
        assert!(correlate_player_request(&mut snapshot, 8, SONG));
        assert_eq!(snapshot.expected_track_uri.as_deref(), Some(SONG));
    }

    #[test]
    fn a_song_paused_while_loading_does_not_start_by_itself() {
        let mut snapshot = PlaybackSnapshot::default();
        let generation = begin_expected_track(&mut snapshot, SONG);
        snapshot.paused_load = Some(generation);
        assert!(waiting_load(&snapshot).is_none());
    }

    #[tokio::test]
    async fn without_internet_the_song_plays_on_until_the_next_one_is_due() {
        let service = LibrespotService::new(PathBuf::from("missing-handover-test-cache"));
        {
            let mut snapshot = service.shared.playback.write().await;
            snapshot.is_playing = true;
            snapshot.audio_started = true;
        }
        assert!(service.wait_while_playing(Duration::from_millis(5)).await);
        begin_expected_track(&mut *service.shared.playback.write().await, SONG);
        assert!(!service.wait_while_playing(Duration::from_secs(60)).await);
        service.shared.playback.write().await.is_playing = false;
        assert!(!service.wait_while_playing(Duration::from_secs(60)).await);
    }
}
