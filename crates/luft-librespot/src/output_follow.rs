use std::{
    collections::VecDeque,
    thread,
    time::{Duration, Instant},
};

use cpal::traits::{DeviceTrait, HostTrait};
use librespot::playback::{
    audio_backend::{Sink, SinkError, SinkResult},
    convert::Converter,
    decoder::AudioPacket,
};
use luft_audio::VisualizerControl;
use tracing::{info, warn};

use crate::output_sink::DeviceSink;

const CHECK_EVERY: Duration = Duration::from_secs(3);
const REFUSED_WAIT: Duration = Duration::from_secs(15);
const REOPEN_PAUSE: Duration = Duration::from_millis(250);
const REOPEN_TRIES: u32 = 8;
const GIVE_UP_AFTER: Duration = Duration::from_secs(4);

pub(crate) trait Output: Sink {
    fn is_lost(&self) -> bool;
    fn hand_over(&mut self) -> VecDeque<Vec<f64>>;
    fn waiting(&mut self) -> Duration;
}

pub(crate) trait Outputs {
    type Device;
    type Output: Output;
    // None: stay on current, or nothing there
    fn next(&self, current: Option<&Self::Device>) -> Option<Self::Device>;
    fn open(&self, device: &Self::Device) -> Result<Self::Output, String>;
}

pub(crate) struct FollowingSink<O: Outputs> {
    outputs: O,
    active: Option<(O::Device, O::Output)>,
    unheard: VecDeque<Vec<f64>>,
    next_check: Instant,
    check_every: Duration,
    reopen_pause: Duration,
    moved: bool,
}

impl<O: Outputs> FollowingSink<O> {
    pub(crate) fn new(outputs: O) -> Self {
        Self {
            outputs,
            active: None,
            unheard: VecDeque::new(),
            next_check: Instant::now(),
            check_every: CHECK_EVERY,
            reopen_pause: REOPEN_PAUSE,
            moved: false,
        }
    }

    fn open(&mut self) -> SinkResult<()> {
        let missing = |error: String| SinkError::NotConnected(error);
        let device = self.outputs.next(None).ok_or_else(|| missing("no audio device".into()))?;
        let mut output = self.outputs.open(&device).map_err(missing)?;
        output.start()?;
        self.active = Some((device, output));
        self.next_check = Instant::now() + self.check_every;
        Ok(())
    }

    fn follow(&mut self) -> bool {
        self.next_check = Instant::now() + self.check_every;
        let Some(next) = self.active.as_ref().and_then(|(device, _)| self.outputs.next(Some(device))) else {
            return false;
        };
        // old one keeps playing meanwhile
        let opened = self.outputs.open(&next).and_then(|mut output| {
            output.start().map_err(|error| error.to_string())?;
            Ok(output)
        });
        match opened {
            Ok(output) => {
                self.shelve();
                self.active = Some((next, output));
                true
            }
            Err(error) => {
                warn!(adapter = "librespot", %error, "new audio device refused, staying");
                self.next_check = Instant::now() + REFUSED_WAIT;
                false
            }
        }
    }

    fn is_lost(&self) -> bool {
        self.active.as_ref().is_some_and(|(_, output)| output.is_lost())
    }

    fn shelve(&mut self) {
        if let Some((_, mut output)) = self.active.take() {
            let mut unheard = output.hand_over();
            unheard.append(&mut self.unheard);
            self.unheard = unheard;
        }
    }

    fn shelve_lost(&mut self) {
        if self.is_lost() {
            self.shelve();
        }
    }

    fn play_unheard(&mut self, converter: &mut Converter) -> SinkResult<()> {
        let Some((_, output)) = &mut self.active else {
            return Ok(());
        };
        while !output.is_lost()
            && let Some(samples) = self.unheard.pop_front()
        {
            output.write(AudioPacket::Samples(samples), converter)?;
        }
        Ok(())
    }
}

impl<O: Outputs> Sink for FollowingSink<O> {
    fn start(&mut self) -> SinkResult<()> {
        self.shelve_lost();
        if self.active.is_none() {
            return self.open();
        }
        if !self.follow()
            && let Some((_, output)) = &mut self.active
        {
            output.start()?;
        }
        Ok(())
    }

    fn stop(&mut self) -> SinkResult<()> {
        self.shelve_lost();
        self.unheard.clear();
        self.moved = false;
        self.active.as_mut().map_or(Ok(()), |(_, output)| output.stop())
    }

    fn cut(&mut self) -> SinkResult<()> {
        self.unheard.clear();
        self.moved = false;
        self.active.as_mut().map_or(Ok(()), |(_, output)| output.cut())
    }

    fn pause_softly(&mut self) -> SinkResult<()> {
        self.shelve_lost();
        self.active.as_mut().map_or(Ok(()), |(_, output)| output.pause_softly())
    }

    fn write(&mut self, packet: AudioPacket, converter: &mut Converter) -> SinkResult<()> {
        let AudioPacket::Samples(samples) = packet else {
            return Err(SinkError::OnWrite("raw audio is not supported".into()));
        };
        self.unheard.push_back(samples);
        if Instant::now() >= self.next_check && !self.is_lost() && self.follow() {
            self.moved = true;
        }
        let started = Instant::now();
        let mut failure = SinkError::NotConnected("audio device keeps failing".into());
        for attempt in 0..REOPEN_TRIES {
            if attempt > 0 {
                if started.elapsed() > GIVE_UP_AFTER {
                    break;
                }
                thread::sleep(self.reopen_pause);
            }
            self.shelve_lost();
            if self.active.is_none() {
                if let Err(error) = self.open() {
                    failure = error;
                    continue;
                }
                self.moved = true;
            }
            self.play_unheard(converter)?;
            if !self.is_lost() {
                return Ok(());
            }
        }
        self.shelve_lost();
        Err(failure)
    }

    fn take_move(&mut self) -> Option<Duration> {
        if !std::mem::take(&mut self.moved) {
            return None;
        }
        self.active.as_mut().map(|(_, output)| output.waiting())
    }
}

impl Output for DeviceSink {
    fn is_lost(&self) -> bool {
        DeviceSink::is_lost(self)
    }

    fn hand_over(&mut self) -> VecDeque<Vec<f64>> {
        DeviceSink::hand_over(self)
    }

    fn waiting(&mut self) -> Duration {
        self.pending()
    }
}

pub(crate) struct SystemOutputs {
    requested: Option<String>,
    latency: VisualizerControl,
}

pub(crate) struct Endpoint {
    device: cpal::Device,
    requested: bool,
}

impl SystemOutputs {
    pub(crate) fn new(requested: Option<String>, latency: VisualizerControl) -> Self {
        Self { requested, latency }
    }
}

impl Outputs for SystemOutputs {
    type Device = Endpoint;
    type Output = DeviceSink;

    fn next(&self, current: Option<&Endpoint>) -> Option<Endpoint> {
        if current.is_some_and(|current| current.requested) {
            return None;
        }
        let host = cpal::default_host();
        if let Some(name) = self.requested.as_deref() {
            let has_name = |device: &cpal::Device| device.name().is_ok_and(|known| known.trim() == name);
            let found = host
                .devices()
                .ok()
                .and_then(|mut devices| devices.find(|device| has_name(device) && device.supports_output()));
            if let Some(device) = found {
                return Some(Endpoint { device, requested: true });
            }
        }
        host.default_output_device()
            .filter(|device| current.is_none_or(|current| !same_device(&current.device, device)))
            .map(|device| Endpoint { device, requested: false })
    }

    fn open(&self, endpoint: &Endpoint) -> Result<DeviceSink, String> {
        if let Some(requested) = self.requested.as_deref().filter(|_| !endpoint.requested) {
            warn!(adapter = "librespot", requested, "audio device missing, falling back to Windows default");
        }
        info!(adapter = "librespot", requested = endpoint.requested, "opening audio device");
        DeviceSink::open(endpoint.device.clone(), self.latency.clone())
    }
}

#[cfg(windows)]
fn same_device(one: &cpal::Device, other: &cpal::Device) -> bool {
    let (cpal::platform::DeviceInner::Wasapi(one), cpal::platform::DeviceInner::Wasapi(other)) =
        (one.as_inner(), other.as_inner());
    one == other
}

#[cfg(not(windows))]
fn same_device(one: &cpal::Device, other: &cpal::Device) -> bool {
    one.name().ok() == other.name().ok()
}

#[cfg(test)]
#[path = "output_follow_tests.rs"]
mod tests;
