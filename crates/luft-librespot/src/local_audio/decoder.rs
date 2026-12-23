use std::{fs::File, path::Path, time::Duration};

use rodio::Source;

#[cfg(windows)]
mod windows;

pub(super) enum Decoder {
    Rodio(rodio::Decoder<std::io::BufReader<File>>),
    #[cfg(windows)]
    Windows(windows::Reader),
}

impl Decoder {
    pub(super) fn open(path: &Path) -> Result<Self, String> {
        #[cfg(windows)]
        {
            match windows::Reader::open(path) {
                Ok(reader) => return Ok(Self::Windows(reader)),
                Err(error) => {
                    let file = File::open(path).map_err(|error| error.to_string())?;
                    return rodio::Decoder::try_from(file)
                        .map(Self::Rodio)
                        .map_err(|fallback| format!("{error}; {fallback}"));
                }
            }
        }
        #[cfg(not(windows))]
        {
            let file = File::open(path).map_err(|error| error.to_string())?;
            rodio::Decoder::try_from(file)
                .map(Self::Rodio)
                .map_err(|error| error.to_string())
        }
    }

    pub(super) fn rate(&self) -> u32 {
        match self {
            Self::Rodio(reader) => reader.sample_rate(),
            #[cfg(windows)]
            Self::Windows(reader) => reader.rate(),
        }
    }

    pub(super) fn duration_ms(&self) -> u64 {
        match self {
            Self::Rodio(reader) => reader.total_duration().unwrap_or_default().as_millis() as u64,
            #[cfg(windows)]
            Self::Windows(reader) => reader.duration_ms(),
        }
    }

    pub(super) fn seek(&mut self, ms: u64) -> Result<(), String> {
        match self {
            Self::Rodio(reader) => reader
                .try_seek(Duration::from_millis(ms))
                .map_err(|error| error.to_string()),
            #[cfg(windows)]
            Self::Windows(reader) => reader.seek(ms).map_err(|error| error.to_string()),
        }
    }

    pub(super) fn decode(&mut self) -> Result<Option<Vec<f64>>, String> {
        match self {
            Self::Rodio(reader) => {
                let channels = usize::from(reader.channels());
                let frames = (reader.sample_rate() / 50) as usize;
                let data: Vec<f32> = reader.take(frames * channels).collect();
                Ok((!data.is_empty()).then(|| stereo(&data, channels)))
            }
            #[cfg(windows)]
            Self::Windows(reader) => reader.decode().map_err(|error| error.to_string()),
        }
    }
}

fn stereo(samples: &[f32], channels: usize) -> Vec<f64> {
    let mut output = Vec::with_capacity(samples.len() / channels * 2);
    for frame in samples.chunks_exact(channels) {
        let left = f64::from(frame[0]);
        let right = frame.get(1).map_or(left, |&sample| f64::from(sample));
        if channels <= 2 {
            output.extend([left, right]);
        } else {
            let center = f64::from(frame[2]) * std::f64::consts::FRAC_1_SQRT_2;
            let surrounds = frame.get(4..).unwrap_or_default();
            let surround_left: f64 = surrounds
                .iter()
                .step_by(2)
                .map(|&sample| f64::from(sample))
                .sum();
            let surround_right: f64 = surrounds
                .iter()
                .skip(1)
                .step_by(2)
                .map(|&sample| f64::from(sample))
                .sum();
            output.extend([
                (left + center + 0.5 * surround_left) * 0.5,
                (right + center + 0.5 * surround_right) * 0.5,
            ]);
        }
    }
    output
}
