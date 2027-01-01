//! Audio device output for Libre.
//!
//! Librespot's own Rodio sink opens the device as 16-bit and lets Rodio
//! convert 44.1 kHz to the device rate by linear interpolation. Windows
//! devices usually run at 48 kHz, so every track lost treble on the way
//! out. This sink opens the device in float, prefers a native 44.1 kHz
//! mode and otherwise converts with `StereoResampler` before Rodio sees the
//! audio, so Rodio never resamples.
//! Every buffer plays through one shared fade (`output_fade.rs`), so a
//! skip, seek or pause is heard at once and without a click.
use std::{
    collections::VecDeque,
    sync::{
        Arc,
        atomic::{AtomicBool, AtomicU64, Ordering},
    },
    thread,
    time::{Duration, Instant},
};

use cpal::traits::{DeviceTrait, HostTrait};
use librespot::playback::{
    NUM_CHANNELS, SAMPLE_RATE,
    audio_backend::{Sink, SinkError, SinkResult},
    convert::Converter,
    decoder::AudioPacket,
};
use luft_audio::{StereoResampler, VisualizerControl};
use tracing::{info, warn};

use crate::output_fade::{FADE_OUT, Fade, Faded};

// in time, short vorbis packets are only 3 ms
const QUEUE_TARGET: Duration = Duration::from_millis(600);
const MAX_QUEUED_BUFFERS: usize = 256;
/// WASAPI shared-mode period plus mixing; not observable through cpal.
const DEVICE_BUFFER: Duration = Duration::from_millis(15);
/// A fade-out is waited for at most this much longer than it lasts.
const FADE_GRACE: Duration = Duration::from_millis(60);
/// Dry runs are counted; one is logged at most this often.
const DRY_LOG_INTERVAL: Duration = Duration::from_secs(10);
const POLL: Duration = Duration::from_millis(10);
/// polls, not time: a sleeping PC doesnt count
const STUCK_POLLS: u32 = 100;
const STOP_GRACE: Duration = Duration::from_millis(500);

/// Audio handed to the device since start, in source frames (44.1 kHz), and how
/// much of it still waited in the queue at the last write. Together: how far
/// the listener really got, e.g. while a dropped session's player plays on
/// from its buffer (session_runtime.rs). One output per app, so shared.
static WRITTEN_FRAMES: AtomicU64 = AtomicU64::new(0);
static QUEUED_MS: AtomicU64 = AtomicU64::new(0);

/// Milliseconds of audio that reached the speaker since start (roughly: what
/// was written minus what still waited).
pub(crate) fn heard_ms() -> u64 {
    let written = WRITTEN_FRAMES.load(Ordering::Relaxed).saturating_mul(1000) / u64::from(SAMPLE_RATE);
    written.saturating_sub(QUEUED_MS.load(Ordering::Relaxed))
}

struct Queued {
    frames: usize,
    source: Vec<f64>,
}

pub(crate) struct DeviceSink {
    sink: rodio::Sink,
    stream: rodio::OutputStream,
    lost: Arc<AtomicBool>,
    rate: u32,
    source_rate: u32,
    track_librespot_progress: bool,
    resampler: Option<StereoResampler>,
    converted: Vec<f32>,
    /// Frames of each buffer still queued in Rodio, oldest first.
    queued: VecDeque<Queued>,
    /// Told after every write how long the queued audio still plays.
    latency: VisualizerControl,
    fade: Arc<Fade>,
    /// A cut whose rest of the queue is not dropped yet.
    cut_at: Option<Instant>,
    /// The last write of audio that was meant to play on; `None` after a
    /// cut, stop or (re)start, when the queue is empty on purpose.
    last_write: Option<Instant>,
    dry_runs: u64,
    dry_logged_at: Option<Instant>,
}

impl DeviceSink {
    pub(crate) fn open(device: cpal::Device, latency: VisualizerControl) -> Result<Self, String> {
        Self::open_with_rate(device, latency, SAMPLE_RATE, true)
    }

    pub(crate) fn open_local(device_name: Option<&str>, source_rate: u32, latency: VisualizerControl) -> Result<Self, String> {
        let host = cpal::default_host();
        let device = match device_name {
            Some(name) => host
                .output_devices()
                .map_err(|error| error.to_string())?
                .find(|device| device.name().ok().as_deref() == Some(name))
                .ok_or_else(|| format!("audio device {name} is not available"))?,
            None => host
                .default_output_device()
                .ok_or_else(|| "no default audio device".to_string())?,
        };
        Self::open_with_rate(device, latency, source_rate, false)
    }

    fn open_with_rate(device: cpal::Device, latency: VisualizerControl, source_rate: u32, track_librespot_progress: bool) -> Result<Self, String> {
        let name = device.name().unwrap_or_default();
        let lost = Arc::new(AtomicBool::new(false));
        let on_error = {
            let lost = Arc::clone(&lost);
            move |error: cpal::StreamError| {
                lost.store(true, Ordering::Relaxed);
                warn!(adapter = "librespot", %error, "audio device went away");
            }
        };
        let default_config = device
            .default_output_config()
            .map_err(|error| error.to_string())?;
        let stereo = device
            .supported_output_configs()
            .map_err(|error| error.to_string())?
            .find(|config| config.channels() == cpal::ChannelCount::from(NUM_CHANNELS));
        // source rate, then device default
        let config = stereo
            .and_then(|config| {
                config
                    .try_with_sample_rate(cpal::SampleRate(source_rate))
                    .or_else(|| config.try_with_sample_rate(default_config.sample_rate()))
            })
            .unwrap_or(default_config);
        let mut stream = match rodio::OutputStreamBuilder::default()
            .with_device(device.clone())
            .with_config(&config.config())
            .with_sample_format(cpal::SampleFormat::F32)
            .with_error_callback(on_error.clone())
            .open_stream()
        {
            Ok(stream) => stream,
            Err(error) => {
                warn!(adapter = "librespot", %error, "float output refused, using the device default");
                rodio::OutputStreamBuilder::from_device(device)
                    .and_then(|builder| builder.with_error_callback(on_error).open_stream_or_fallback())
                    .map_err(|error| error.to_string())?
            }
        };
        stream.log_on_drop(false);
        let rate = stream.config().sample_rate();
        let resampler = StereoResampler::new(source_rate, rate);
        info!(
            adapter = "librespot",
            device = %name,
            device_rate = rate,
            device_channels = stream.config().channel_count(),
            sample_format = ?stream.config().sample_format(),
            resampling = resampler.is_some(),
            "audio output opened"
        );
        Ok(Self {
            sink: rodio::Sink::connect_new(stream.mixer()),
            stream,
            lost,
            rate,
            source_rate,
            track_librespot_progress,
            resampler,
            converted: Vec::new(),
            queued: VecDeque::new(),
            latency,
            fade: Fade::new(),
            cut_at: None,
            last_write: None,
            dry_runs: 0,
            dry_logged_at: None,
        })
    }

    pub(crate) fn pending(&mut self) -> Duration {
        Duration::from_secs_f64(self.pending_frames() as f64 / f64::from(self.rate))
    }

    pub(crate) fn set_gain(&self, gain: f32) { self.sink.set_volume(gain); }

    pub(crate) fn discard(&mut self) {
        let _ = self.cut();
        self.finish_cut();
        self.sink.pause();
    }

    pub(crate) fn is_lost(&self) -> bool {
        self.lost.load(Ordering::Relaxed)
    }

    // fades out, gives back what nobody heard
    pub(crate) fn hand_over(&mut self) -> VecDeque<Vec<f64>> {
        self.finish_cut();
        self.fade.fall();
        self.wait_until_faded(Instant::now());
        self.sink.pause();
        self.uncount_pending();
        let played = self.played_of_front();
        let mut unheard: VecDeque<_> = self.queued.drain(..).map(|queued| (queued.frames, queued.source)).collect();
        if let Some((frames, source)) = unheard.front_mut() {
            drop_played(source, played, *frames);
        }
        self.forget_queue();
        unheard.into_iter().map(|(_, source)| source).filter(|source| !source.is_empty()).collect()
    }

    /// Device frames written but not heard yet.
    fn pending_frames(&mut self) -> usize {
        let played = self.played_of_front();
        let pending: usize = self.queued.iter().map(|queued| queued.frames).sum();
        pending.saturating_sub(played)
    }

    fn played_of_front(&mut self) -> usize {
        while self.queued.len() > self.sink.len() {
            self.queued.pop_front();
        }
        let played = (self.sink.get_pos().as_secs_f64() * f64::from(self.rate)) as usize;
        played.min(self.queued.front().map_or(0, |queued| queued.frames))
    }

    // never heard, see heard_ms
    fn uncount_pending(&mut self) {
        if self.track_librespot_progress {
            let dropped = self.pending_frames() as u64 * u64::from(self.source_rate) / u64::from(self.rate);
            WRITTEN_FRAMES.fetch_sub(dropped.min(WRITTEN_FRAMES.load(Ordering::Relaxed)), Ordering::Relaxed);
        }
    }

    // rodio's clear() waits forever on a dead device
    fn empty_queue(&mut self) {
        self.fade.silence();
        let sink = rodio::Sink::connect_new(self.stream.mixer());
        sink.set_volume(self.sink.volume());
        if self.sink.is_paused() {
            sink.pause();
        }
        self.sink = sink;
        self.fade = Fade::new();
        self.fade.silence();
        self.forget_queue();
    }

    fn wait_for_room(&mut self) {
        let mut stuck = Stuck::default();
        while queue_is_full(self.sink.len(), self.pending()) && !self.is_lost() {
            thread::sleep(POLL);
            if stuck.at((self.sink.len(), self.sink.get_pos())) {
                warn!(adapter = "librespot", "audio device stopped taking audio");
                self.lost.store(true, Ordering::Relaxed);
            }
        }
    }

    /// Time until the newest written sample reaches the speaker.
    fn report_latency(&mut self) {
        let frames = self.pending_frames();
        let waiting = Duration::from_secs_f64(frames as f64 / f64::from(self.rate)) + DEVICE_BUFFER;
        if self.track_librespot_progress {
            QUEUED_MS.store(waiting.as_millis() as u64, Ordering::Relaxed);
        }
        self.latency.set_output_latency(waiting);
    }

    /// The audio thread runs the fade; it ends early if the queue runs dry.
    fn wait_until_faded(&self, since: Instant) {
        let deadline = since + FADE_OUT + FADE_GRACE;
        while !self.fade.is_silent()
            && !self.sink.empty()
            && !self.sink.is_paused()
            && !self.is_lost()
            && Instant::now() < deadline
        {
            thread::sleep(Duration::from_millis(2));
        }
    }

    /// Drops what is left before a cut, once it has faded out.
    fn finish_cut(&mut self) {
        let Some(since) = self.cut_at.take() else {
            return;
        };
        self.wait_until_faded(since);
        self.uncount_pending();
        self.empty_queue();
    }

    /// The queue ran dry between two writes: the speaker fell silent while
    /// the decoder had nothing ready (download stall, busy machine), or the
    /// next song's load took longer than the previous one's tail. Logged so
    /// the logs show whether and when that happens.
    fn note_dry_run(&mut self) {
        let Some(last) = self.last_write.take() else {
            return;
        };
        if self.queued.is_empty() || !self.sink.empty() || self.sink.is_paused() {
            return;
        }
        let Some(silence) = silence_after(last.elapsed(), Duration::from_millis(QUEUED_MS.load(Ordering::Relaxed))) else {
            return;
        };
        self.dry_runs += 1;
        if self.dry_logged_at.is_some_and(|at| at.elapsed() < DRY_LOG_INTERVAL) {
            return;
        }
        self.dry_logged_at = Some(Instant::now());
        warn!(
            adapter = "librespot",
            phase = "audio-dry",
            silence_ms = silence.as_millis() as u64,
            dry_runs = self.dry_runs,
            "audio queue ran dry before the next packet"
        );
    }

    fn forget_queue(&mut self) {
        self.last_write = None;
        self.queued.clear();
        if self.track_librespot_progress {
            QUEUED_MS.store(0, Ordering::Relaxed);
        }
        self.latency.set_output_latency(DEVICE_BUFFER);
        // The next audio (seek, new track) must not continue an old waveform.
        if let Some(resampler) = &mut self.resampler {
            resampler.reset();
        }
    }
}

impl Sink for DeviceSink {
    fn start(&mut self) -> SinkResult<()> {
        self.finish_cut();
        self.fade.rise();
        self.sink.play();
        // A resume plays the kept queue; its silence was the pause.
        self.last_write = None;
        self.report_latency();
        Ok(())
    }

    fn stop(&mut self) -> SinkResult<()> {
        self.finish_cut();
        // soft-paused, queue wont drain
        if !self.sink.is_paused() {
            let deadline = Instant::now() + self.pending() + STOP_GRACE;
            while !self.sink.empty() && !self.is_lost() && Instant::now() < deadline {
                thread::sleep(POLL);
            }
        }
        self.sink.pause();
        self.empty_queue();
        Ok(())
    }

    fn cut(&mut self) -> SinkResult<()> {
        self.fade.fall();
        self.cut_at = Some(Instant::now());
        // Paused or empty, nothing is audible: drop the rest right away.
        if self.sink.is_paused() || self.sink.empty() {
            self.finish_cut();
        }
        Ok(())
    }

    fn pause_softly(&mut self) -> SinkResult<()> {
        self.finish_cut();
        self.fade.fall();
        self.wait_until_faded(Instant::now());
        self.sink.pause();
        self.fade.silence();
        Ok(())
    }

    fn write(&mut self, packet: AudioPacket, converter: &mut Converter) -> SinkResult<()> {
        self.finish_cut();
        if self.track_librespot_progress { self.note_dry_run(); }
        self.fade.rise();
        let samples = packet
            .samples()
            .map_err(|error| SinkError::OnWrite(error.to_string()))?;
        if self.track_librespot_progress {
            WRITTEN_FRAMES.fetch_add((samples.len() / usize::from(NUM_CHANNELS)) as u64, Ordering::Relaxed);
        }
        let output = match &mut self.resampler {
            Some(resampler) => {
                resampler.process(samples, &mut self.converted);
                std::mem::take(&mut self.converted)
            }
            None => converter.f64_to_f32(samples),
        };
        if !output.is_empty() {
            let frames = output.len() / usize::from(NUM_CHANNELS);
            let buffer = rodio::buffer::SamplesBuffer::new(
                cpal::ChannelCount::from(NUM_CHANNELS),
                self.rate,
                output,
            );
            self.sink.append(Faded::new(buffer, Arc::clone(&self.fade)));
            let source = match packet {
                AudioPacket::Samples(source) => source,
                AudioPacket::Raw(_) => Vec::new(),
            };
            self.queued.push_back(Queued { frames, source });
        }
        self.wait_for_room();
        self.report_latency();
        self.last_write = Some(Instant::now());
        Ok(())
    }
}

fn queue_is_full(buffers: usize, waiting: Duration) -> bool {
    buffers > MAX_QUEUED_BUFFERS || (buffers > 1 && waiting > QUEUE_TARGET)
}

/// How long the speaker was silent when audio last written `since` ago had
/// `queued` of play time left; `None` while it still played.
fn silence_after(since: Duration, queued: Duration) -> Option<Duration> {
    since.checked_sub(queued).filter(|silence| !silence.is_zero())
}

#[derive(Default)]
struct Stuck {
    seen: Option<(usize, Duration)>,
    polls: u32,
}

impl Stuck {
    fn at(&mut self, progress: (usize, Duration)) -> bool {
        self.polls = if self.seen == Some(progress) { self.polls + 1 } else { 0 };
        self.seen = Some(progress);
        self.polls >= STUCK_POLLS
    }
}

fn drop_played(source: &mut Vec<f64>, played: usize, frames: usize) {
    let channels = usize::from(NUM_CHANNELS);
    let heard = source.len() / channels * played / frames.max(1);
    source.drain(..(heard * channels).min(source.len()));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_queue_that_moves_is_never_stuck() {
        let mut stuck = Stuck::default();
        assert!((0..1_000).all(|poll| !stuck.at((27, Duration::from_millis(poll / 50)))));
        assert_eq!((0..1_000).position(|_| stuck.at((27, Duration::from_secs(9)))), Some(STUCK_POLLS as usize));
    }

    #[test]
    fn short_packets_fill_the_queue_as_long_as_normal_ones() {
        let waiting = |buffers: u32, samples: u32| Duration::from_secs(1) * (buffers * samples) / SAMPLE_RATE;
        assert!(!queue_is_full(26, waiting(26, 128)));
        assert!(!queue_is_full(200, waiting(200, 128)));
        assert!(queue_is_full(210, waiting(210, 128)));
        assert!(!queue_is_full(25, waiting(25, 1024)));
        assert!(queue_is_full(27, waiting(27, 1024)));
        assert!(queue_is_full(MAX_QUEUED_BUFFERS + 1, Duration::ZERO));
        assert!(!queue_is_full(1, Duration::from_secs(2)));
    }

    #[test]
    fn only_the_unheard_frames_of_a_buffer_move_on() {
        // 4 source frames became 8 device frames, 4 of them played
        let mut source = vec![1.0, 1.0, 2.0, 2.0, 3.0, 3.0, 4.0, 4.0];
        drop_played(&mut source, 4, 8);
        assert_eq!(source, [3.0, 3.0, 4.0, 4.0]);
        drop_played(&mut source, 8, 8);
        assert!(source.is_empty());
    }

    #[test]
    fn silence_is_what_the_queue_did_not_cover() {
        assert_eq!(silence_after(Duration::from_millis(400), Duration::from_millis(500)), None);
        assert_eq!(
            silence_after(Duration::from_millis(900), Duration::from_millis(500)),
            Some(Duration::from_millis(400))
        );
    }
}
