use super::*;
use librespot::playback::mixer::{Mixer, VolumeGetter};
use std::sync::Mutex as SyncMutex;

// Spotify answers quick reports with 429
const QUIET: Duration = Duration::from_millis(800);
const REPORT_GAP: Duration = Duration::from_secs(3);

struct VolumeState {
    reported: u16,
    desired: u16,
    pending: bool,
    in_flight: Option<u16>,
}

/// Audio gain changes locally; Connect hears the last value once it rests.
pub(super) struct LocalVolume {
    inner: Arc<dyn Mixer>,
    state: SyncMutex<VolumeState>,
    changed: watch::Sender<()>,
}

impl LocalVolume {
    pub(super) fn new(inner: Arc<dyn Mixer>) -> Self {
        let volume = inner.volume();
        let (changed, _) = watch::channel(());
        Self {
            inner,
            state: SyncMutex::new(VolumeState {
                reported: volume,
                desired: volume,
                pending: false,
                in_flight: None,
            }),
            changed,
        }
    }

    pub(super) fn request(&self, volume: u16) {
        let mut state = self.state.lock().unwrap();
        state.desired = volume;
        state.pending = state.in_flight.is_some() || state.reported != volume;
        self.inner.set_volume(volume);
        drop(state);
        self.changed.send_replace(());
    }

    pub(super) fn audible_volume(&self) -> u16 {
        self.inner.volume()
    }

    pub(super) fn sync_again(&self) {
        self.changed.send_replace(());
    }

    pub(super) fn forget_sync(&self) {
        let mut state = self.state.lock().unwrap();
        state.pending |= state.in_flight.take().is_some();
    }

    fn take_sync_target(&self) -> Option<u16> {
        let mut state = self.state.lock().unwrap();
        if !state.pending || state.in_flight.is_some() {
            return None;
        }
        if state.desired == state.reported {
            state.pending = false;
            return None;
        }
        let target = state.desired;
        state.in_flight = Some(target);
        Some(target)
    }
}

impl Mixer for LocalVolume {
    fn open(config: MixerConfig) -> Result<Self, librespot::core::Error> {
        Ok(Self::new(Arc::new(mixer::softmixer::SoftMixer::open(
            config,
        )?)))
    }

    // Connect compares against its last applied value, not the local preview.
    // Otherwise it could skip the final acknowledgement as an apparent no-op.
    fn volume(&self) -> u16 {
        self.state.lock().unwrap().reported
    }

    fn set_volume(&self, volume: u16) {
        let mut state = self.state.lock().unwrap();
        state.reported = volume;
        if state.in_flight == Some(volume) {
            state.in_flight = None;
            state.pending = state.desired != volume;
        }
        if !state.pending {
            state.desired = volume;
        }
        self.inner.set_volume(state.desired);
        drop(state);
        self.changed.send_replace(());
    }

    fn get_soft_volume(&self) -> Box<dyn VolumeGetter + Send> {
        self.inner.get_soft_volume()
    }
}

pub(super) fn spawn_volume_sync(
    shared: Arc<Shared>,
    mixer: Arc<LocalVolume>,
    epoch: u64,
) -> tokio::task::JoinHandle<()> {
    let mut changed = mixer.changed.subscribe();
    tokio::spawn(async move {
        let mut reported_at: Option<Instant> = None;
        loop {
            if shared.session_epoch.load(Ordering::SeqCst) != epoch {
                break;
            }
            {
                let session = shared.session.lock().await;
                if shared.session_epoch.load(Ordering::SeqCst) != epoch {
                    break;
                }
                let Some(active) = session.as_ref() else {
                    break;
                };
                // an inactive Spirc swallows it
                if active.link == SpircLink::Owned
                    && let Some(target) = mixer.take_sync_target()
                {
                    if let Err(error) = active.spirc.set_volume(target) {
                        warn!(%error, adapter = "librespot", "local volume applied but Connect sync stopped");
                        break;
                    }
                    reported_at = Some(Instant::now());
                }
            }
            if changed.changed().await.is_err() || !settled(&mut changed, rest_before_report(reported_at)).await {
                break;
            }
        }
    })
}

fn rest_before_report(reported_at: Option<Instant>) -> Duration {
    reported_at.map_or(Duration::ZERO, |at| REPORT_GAP.saturating_sub(at.elapsed())).max(QUIET)
}

// false: mixer is gone
async fn settled(changed: &mut watch::Receiver<()>, rest: Duration) -> bool {
    loop {
        match tokio::time::timeout(rest, changed.changed()).await {
            Ok(Ok(())) => {}
            Ok(Err(_)) => return false,
            Err(_) => return true,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn a_moving_slider_is_reported_once_it_rests() {
        let (slider, mut changed) = watch::channel(());
        let rest = Duration::from_millis(300);
        let waiting = tokio::spawn(async move { settled(&mut changed, rest).await });
        for _ in 0..8 {
            tokio::time::sleep(Duration::from_millis(50)).await;
            slider.send_replace(());
        }
        assert!(!waiting.is_finished());
        assert!(waiting.await.unwrap());

        assert_eq!(rest_before_report(None), QUIET);
        assert!(rest_before_report(Some(Instant::now())) > QUIET);
    }

    fn mixer() -> LocalVolume {
        LocalVolume::open(MixerConfig::default()).unwrap()
    }

    #[test]
    fn local_volume_coalesces_while_connect_is_stalled() {
        let mixer = mixer();
        mixer.set_volume(10_000);
        mixer.request(20_000);
        assert_eq!(mixer.take_sync_target(), Some(20_000));
        mixer.request(30_000);
        mixer.request(40_000);
        assert_eq!(mixer.audible_volume(), 40_000);
        assert_eq!(mixer.take_sync_target(), None);
        mixer.set_volume(20_000); // Delayed response must not lower audible gain.
        assert_eq!(mixer.audible_volume(), 40_000);
        assert_eq!(mixer.take_sync_target(), Some(40_000));
        mixer.set_volume(40_000);
        assert_eq!(mixer.take_sync_target(), None);
        mixer.set_volume(15_000); // Remote changes still work after local delivery.
        assert_eq!(mixer.audible_volume(), 15_000);
    }

    #[test]
    fn local_volume_survives_a_lost_session() {
        let mixer = mixer();
        mixer.set_volume(10_000);
        mixer.request(20_000);
        assert_eq!(mixer.take_sync_target(), Some(20_000));
        mixer.forget_sync();
        mixer.set_volume(20_000); // the new Spirc starts with it
        assert_eq!(mixer.take_sync_target(), None);
        mixer.set_volume(5_000);
        assert_eq!(mixer.audible_volume(), 5_000);
    }

    #[test]
    fn local_volume_mute_and_return_to_original_survive_old_ack() {
        let mixer = mixer();
        mixer.set_volume(10_000);
        mixer.request(20_000);
        assert_eq!(mixer.take_sync_target(), Some(20_000));
        mixer.request(0);
        assert_eq!(mixer.audible_volume(), 0);
        mixer.request(10_000);
        mixer.set_volume(20_000);
        assert_eq!(mixer.audible_volume(), 10_000);
        assert_eq!(mixer.take_sync_target(), Some(10_000));
        mixer.set_volume(10_000);
        mixer.request(10_000);
        assert_eq!(mixer.take_sync_target(), None);
    }
}
