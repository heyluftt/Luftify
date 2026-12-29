use std::sync::atomic::AtomicUsize;

use super::*;
use crate::{audio_backend::SinkResult, core::SessionConfig};

#[derive(Default)]
struct Device {
    missing: AtomicBool,
    writes: AtomicUsize,
    dies_after: AtomicUsize,
}

struct FakeSink(Arc<Device>);

impl FakeSink {
    fn check(&self) -> SinkResult<()> {
        match self.0.missing.load(Ordering::SeqCst) {
            true => Err(SinkError::NotConnected("nothing plugged in".into())),
            false => Ok(()),
        }
    }
}

impl Sink for FakeSink {
    fn start(&mut self) -> SinkResult<()> {
        self.check()
    }

    fn write(&mut self, _: AudioPacket, _: &mut Converter) -> SinkResult<()> {
        if self.0.writes.fetch_add(1, Ordering::SeqCst) + 1 == self.0.dies_after.load(Ordering::SeqCst) {
            self.0.missing.store(true, Ordering::SeqCst);
        }
        self.check()
    }
}

async fn until(events: &mut PlayerEventChannel, stop: fn(&PlayerEvent) -> bool) -> Vec<PlayerEvent> {
    let mut seen = Vec::new();
    loop {
        let event = tokio::time::timeout(Duration::from_secs(10), events.recv())
            .await
            .expect("player hangs")
            .expect("player died");
        let done = stop(&event);
        seen.push(event);
        if done {
            return seen;
        }
    }
}

fn missing(events: &[PlayerEvent]) -> usize {
    events.iter().filter(|event| matches!(event, PlayerEvent::OutputUnavailable { .. })).count()
}

fn playing(events: &[PlayerEvent]) -> usize {
    events.iter().filter(|event| matches!(event, PlayerEvent::Playing { .. })).count()
}

#[test]
fn a_song_waits_for_a_device_and_goes_on() {
    tokio::runtime::Runtime::new().unwrap().block_on(async {
        let device = Arc::new(Device::default());
        device.missing.store(true, Ordering::SeqCst);
        let config = PlayerConfig {
            local_file_directories: vec![concat!(env!("CARGO_MANIFEST_DIR"), "/test-data").into()],
            ..PlayerConfig::default()
        };
        let sink = FakeSink(Arc::clone(&device));
        let player = Player::new(
            config,
            Session::new(SessionConfig::default(), None),
            Box::new(crate::mixer::NoOpVolume),
            move || Box::new(sink),
        );
        let mut events = player.get_player_event_channel();
        let song = SpotifyUri::Local {
            artist: "luft".into(),
            album_title: "test".into(),
            track_title: "silence".into(),
            duration: Duration::from_secs(2),
        };
        let paused = |event: &PlayerEvent| matches!(event, PlayerEvent::Paused { .. });

        player.load(song, true, 0);
        let seen = until(&mut events, paused).await;
        assert_eq!((missing(&seen), playing(&seen)), (1, 0));
        player.play();
        let seen = until(&mut events, paused).await;
        assert_eq!((missing(&seen), playing(&seen)), (1, 0));

        device.dies_after.store(5, Ordering::SeqCst);
        device.missing.store(false, Ordering::SeqCst);
        player.play();
        let seen = until(&mut events, paused).await;
        assert_eq!((missing(&seen), playing(&seen)), (1, 1));
        assert_eq!(device.writes.load(Ordering::SeqCst), 5);

        device.missing.store(false, Ordering::SeqCst);
        player.play();
        let seen = until(&mut events, |event| matches!(event, PlayerEvent::EndOfTrack { .. })).await;
        assert_eq!((missing(&seen), playing(&seen)), (0, 1));
        assert!(!player.is_invalid());
    });
}
