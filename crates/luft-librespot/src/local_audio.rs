mod decoder;
mod track;

use std::{
    path::PathBuf,
    sync::{
        Arc, Mutex, OnceLock, RwLock,
        atomic::{AtomicU32, Ordering},
        mpsc::{self, Receiver, RecvTimeoutError, Sender},
    },
    thread,
    time::Duration,
};

use luft_audio::{DspControl, VisualizerControl};
use serde::Serialize;

use track::Track;

#[derive(Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum LocalPhase {
    Loading,
    Playing,
    Paused,
    Ended,
    Error,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalSnapshot {
    pub id: String,
    pub phase: LocalPhase,
    pub position_ms: u64,
    pub duration_ms: u64,
}

pub enum LocalAction {
    Pause,
    Resume,
    Seek(u64),
    Stop,
}

enum Message {
    Open {
        id: String,
        path: PathBuf,
        device: Option<String>,
    },
    Transport {
        id: String,
        action: LocalAction,
    },
    Device(Option<String>),
    Stop(String),
}

type Status = Arc<RwLock<Option<LocalSnapshot>>>;

pub struct LocalAudio {
    channel: OnceLock<Sender<Message>>,
    dsp: DspControl,
    visualizer: VisualizerControl,
    status: Status,
    gain: Arc<AtomicU32>,
    sending: Mutex<()>,
}

impl LocalAudio {
    pub(crate) fn new(dsp: DspControl, visualizer: VisualizerControl) -> Self {
        let status = Status::default();
        let gain = Arc::new(AtomicU32::new(0.25_f32.to_bits()));
        Self {
            channel: OnceLock::new(),
            status,
            gain,
            sending: Mutex::new(()),
            dsp,
            visualizer,
        }
    }

    fn channel(&self) -> &Sender<Message> {
        self.channel.get_or_init(|| {
            let (send, receive) = mpsc::channel();
            let status = self.status.clone();
            let gain = self.gain.clone();
            let dsp = self.dsp.clone();
            let visualizer = self.visualizer.clone();
            thread::spawn(move || run(receive, status, gain, dsp, visualizer));
            send
        })
    }

    pub fn open(&self, id: String, path: PathBuf, device: Option<String>) -> Result<(), String> {
        let _guard = self.sending.lock().unwrap();
        *self.status.write().unwrap() = Some(LocalSnapshot {
            id: id.clone(),
            phase: LocalPhase::Loading,
            position_ms: 0,
            duration_ms: 0,
        });
        self.channel()
            .send(Message::Open { id, path, device })
            .map_err(|error| error.to_string())
    }

    pub fn transport(&self, id: String, action: LocalAction) {
        if let Some(channel) = self.channel.get() {
            let _ = channel.send(Message::Transport { id, action });
        }
    }

    pub fn stop(&self) {
        let _guard = self.sending.lock().unwrap();
        if let (Some(channel), Some(active)) =
            (self.channel.get(), self.status.write().unwrap().take())
        {
            let _ = channel.send(Message::Stop(active.id));
        }
    }

    pub fn set_device(&self, device: Option<String>) {
        if let Some(channel) = self.channel.get() {
            let _ = channel.send(Message::Device(device));
        }
    }

    pub fn set_gain(&self, gain: f32) {
        if gain.is_finite() {
            self.gain
                .store(gain.clamp(0.0, 1.0).to_bits(), Ordering::Relaxed);
        }
    }

    pub fn snapshot(&self) -> Option<LocalSnapshot> {
        self.status.read().unwrap().clone()
    }
}

fn publish(status: &Status, snapshot: LocalSnapshot) {
    let mut guard = status.write().unwrap();
    if guard
        .as_ref()
        .is_some_and(|active| active.id == snapshot.id)
    {
        *guard = Some(snapshot);
    }
}

fn run(
    receive: Receiver<Message>,
    status: Status,
    gain: Arc<AtomicU32>,
    dsp: DspControl,
    visualizer: VisualizerControl,
) {
    let mut track: Option<Track> = None;
    loop {
        let message = if track.is_some() {
            match receive.recv_timeout(Duration::from_millis(12)) {
                Ok(message) => Some(message),
                Err(RecvTimeoutError::Timeout) => None,
                Err(RecvTimeoutError::Disconnected) => return,
            }
        } else {
            match receive.recv() {
                Ok(message) => Some(message),
                Err(_) => return,
            }
        };
        let current_gain = f32::from_bits(gain.load(Ordering::Relaxed));
        match message {
            Some(Message::Open { id, path, device }) => {
                track = None;
                match Track::open(
                    id.clone(),
                    &path,
                    device,
                    current_gain,
                    dsp.clone(),
                    visualizer.clone(),
                ) {
                    Ok(next) => track = Some(next),
                    Err(error) => {
                        tracing::warn!(%error, "local audio could not start");
                        publish(
                            &status,
                            LocalSnapshot {
                                id,
                                phase: LocalPhase::Error,
                                position_ms: 0,
                                duration_ms: 0,
                            },
                        );
                    }
                }
            }
            Some(Message::Stop(id)) => {
                if track.as_ref().is_some_and(|track| track.state.id == id) {
                    track = None;
                }
            }
            Some(Message::Transport { id, action }) => {
                if let Some(active) = track.as_mut().filter(|track| track.state.id == id) {
                    if matches!(action, LocalAction::Stop) {
                        track = None;
                        let mut guard = status.write().unwrap();
                        if guard.as_ref().is_some_and(|active| active.id == id) {
                            *guard = None;
                        }
                    } else if let Err(error) = active.transport(action) {
                        active.fail(&error);
                    }
                }
            }
            Some(Message::Device(device)) => {
                if let Some(active) = &mut track {
                    if let Err(error) = active.switch_device(device, current_gain) {
                        tracing::warn!(%error, "local audio output could not change");
                    }
                }
            }
            None => {}
        }
        if let Some(active) = &mut track {
            if let Err(error) = active.tick(current_gain) {
                active.fail(&error);
            }
            publish(&status, active.state.clone());
        }
    }
}
