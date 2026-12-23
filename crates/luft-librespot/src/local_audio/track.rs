use std::{path::Path, time::Duration};

use librespot::playback::{audio_backend::Sink, convert::Converter, decoder::AudioPacket};
use luft_audio::{DspControl, DspProcessor, VisualizerAnalyzer, VisualizerControl};

use super::{LocalAction, LocalPhase, LocalSnapshot, decoder::Decoder};
use crate::output_sink::DeviceSink;

const BUFFER: Duration = Duration::from_millis(140);

pub(super) struct Track {
    pub(super) state: LocalSnapshot,
    decoder: Decoder,
    sink: DeviceSink,
    converter: Converter,
    dsp: DspProcessor,
    analyzer: VisualizerAnalyzer,
    visualizer: VisualizerControl,
    device: Option<String>,
    decoded_ms: f64,
    eof: bool,
}

impl Track {
    pub(super) fn open(
        id: String,
        path: &Path,
        device: Option<String>,
        gain: f32,
        dsp: DspControl,
        visualizer: VisualizerControl,
    ) -> Result<Self, String> {
        let decoder = Decoder::open(path)?;
        let rate = decoder.rate();
        let mut sink = open_output(device.as_deref(), rate, visualizer.clone())?;
        sink.set_gain(gain);
        sink.start().map_err(|error| error.to_string())?;
        Ok(Self {
            state: LocalSnapshot {
                id,
                phase: LocalPhase::Playing,
                position_ms: 0,
                duration_ms: decoder.duration_ms(),
            },
            decoder,
            sink,
            converter: Converter::new(None),
            dsp: DspProcessor::new(rate, dsp),
            analyzer: VisualizerAnalyzer::new(rate, visualizer.clone()),
            visualizer,
            device,
            decoded_ms: 0.0,
            eof: false,
        })
    }

    pub(super) fn transport(&mut self, action: LocalAction) -> Result<(), String> {
        match action {
            LocalAction::Pause if self.state.phase == LocalPhase::Playing => {
                self.sink
                    .pause_softly()
                    .map_err(|error| error.to_string())?;
                self.analyzer.reset();
                self.state.phase = LocalPhase::Paused;
                self.update_position();
            }
            LocalAction::Resume if self.state.phase == LocalPhase::Ended => {
                self.seek(0)?;
                self.sink.start().map_err(|error| error.to_string())?;
                self.state.phase = LocalPhase::Playing;
            }
            LocalAction::Resume if self.state.phase == LocalPhase::Paused => {
                self.sink.start().map_err(|error| error.to_string())?;
                self.state.phase = LocalPhase::Playing;
            }
            LocalAction::Seek(position) if self.state.phase != LocalPhase::Error => {
                self.seek(position)?;
                if self.state.phase == LocalPhase::Ended {
                    self.state.phase = LocalPhase::Paused;
                }
            }
            _ => {}
        }
        Ok(())
    }

    pub(super) fn tick(&mut self, gain: f32) -> Result<(), String> {
        self.sink.set_gain(gain);
        if self.state.phase != LocalPhase::Playing {
            return Ok(());
        }
        while !self.eof && self.sink.pending() < BUFFER {
            if let Some(mut samples) = self.decoder.decode()? {
                self.decoded_ms += samples.len() as f64 * 500.0 / f64::from(self.decoder.rate());
                self.dsp.process_interleaved_stereo(&mut samples);
                self.analyzer.process_interleaved_stereo(&samples);
                self.sink
                    .write(AudioPacket::Samples(samples), &mut self.converter)
                    .map_err(|error| error.to_string())?;
            } else {
                self.eof = true;
            }
        }
        self.update_position();
        if self.eof && self.sink.pending().is_zero() {
            self.sink.stop().map_err(|error| error.to_string())?;
            self.analyzer.reset();
            self.state.duration_ms = self.decoded_ms.round() as u64;
            self.state.position_ms = self.state.duration_ms;
            self.state.phase = LocalPhase::Ended;
        }
        Ok(())
    }

    pub(super) fn switch_device(
        &mut self,
        device: Option<String>,
        gain: f32,
    ) -> Result<(), String> {
        if self.device == device || self.state.phase == LocalPhase::Error {
            return Ok(());
        }
        let next = open_output(
            device.as_deref(),
            self.decoder.rate(),
            self.visualizer.clone(),
        )?;
        next.set_gain(gain);
        self.update_position();
        self.seek(self.state.position_ms)?;
        self.sink = next;
        self.device = device;
        if self.state.phase == LocalPhase::Playing {
            self.sink.start().map_err(|error| error.to_string())?;
        }
        Ok(())
    }

    pub(super) fn fail(&mut self, error: &str) {
        tracing::warn!(%error, "local audio stopped");
        self.sink.discard();
        self.analyzer.reset();
        self.state.phase = LocalPhase::Error;
    }

    fn seek(&mut self, position: u64) -> Result<(), String> {
        let target = if self.state.duration_ms == 0 {
            position
        } else {
            position.min(self.state.duration_ms)
        };
        self.decoder.seek(target)?;
        self.sink.discard();
        if self.state.phase == LocalPhase::Playing {
            self.sink.start().map_err(|error| error.to_string())?;
        }
        self.analyzer.reset();
        self.dsp.clear_tail();
        self.decoded_ms = target as f64;
        self.state.position_ms = target;
        self.eof = false;
        Ok(())
    }

    fn update_position(&mut self) {
        let buffered = self.sink.pending().as_secs_f64() * 1_000.0;
        self.state.position_ms = (self.decoded_ms - buffered).max(0.0).round() as u64;
    }
}

impl Drop for Track {
    fn drop(&mut self) {
        self.sink.discard();
        self.analyzer.reset();
    }
}

fn open_output(
    device: Option<&str>,
    rate: u32,
    visualizer: VisualizerControl,
) -> Result<DeviceSink, String> {
    DeviceSink::open_local(device, rate, visualizer.clone()).or_else(|error| {
        if device.is_none() {
            return Err(error);
        }
        tracing::warn!(%error, "using default device for local audio");
        DeviceSink::open_local(None, rate, visualizer)
    })
}
