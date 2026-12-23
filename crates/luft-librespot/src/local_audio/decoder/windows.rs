use std::{mem::ManuallyDrop, os::windows::ffi::OsStrExt, path::Path, ptr, slice};

use windows::{
    Win32::{
        Media::MediaFoundation::*,
        System::{
            Com::{COINIT_MULTITHREADED, CoInitializeEx, CoUninitialize, StructuredStorage::*},
            Variant::VT_I8,
        },
    },
    core::{GUID, PCWSTR, Result},
};

use super::stereo;

const AUDIO: u32 = MF_SOURCE_READER_FIRST_AUDIO_STREAM.0 as u32;

struct MediaFoundation;

impl MediaFoundation {
    fn start() -> Result<Self> {
        unsafe {
            CoInitializeEx(None, COINIT_MULTITHREADED).ok()?;
            if let Err(error) = MFStartup(MF_VERSION, MFSTARTUP_FULL) {
                CoUninitialize();
                return Err(error);
            }
        }
        Ok(Self)
    }
}

impl Drop for MediaFoundation {
    fn drop(&mut self) {
        unsafe {
            let _ = MFShutdown();
            CoUninitialize();
        }
    }
}

pub(in crate::local_audio) struct Reader {
    reader: IMFSourceReader,
    _runtime: MediaFoundation,
    rate: u32,
    channels: usize,
    duration_ms: u64,
    trim_until: Option<i64>,
}

impl Reader {
    pub(super) fn open(path: &Path) -> Result<Self> {
        let runtime = MediaFoundation::start()?;
        let path = media_foundation_path(path);
        unsafe {
            let reader = MFCreateSourceReaderFromURL(PCWSTR(path.as_ptr()), None)?;
            reader.SetStreamSelection(MF_SOURCE_READER_ALL_STREAMS.0 as u32, false)?;
            reader.SetStreamSelection(AUDIO, true)?;
            let target = MFCreateMediaType()?;
            target.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Audio)?;
            target.SetGUID(&MF_MT_SUBTYPE, &MFAudioFormat_Float)?;
            reader.SetCurrentMediaType(AUDIO, None, &target)?;
            let output = reader.GetCurrentMediaType(AUDIO)?;
            let rate = output.GetUINT32(&MF_MT_AUDIO_SAMPLES_PER_SECOND)?;
            let channels = output.GetUINT32(&MF_MT_AUDIO_NUM_CHANNELS)? as usize;
            if rate == 0 || channels == 0 {
                return Err(windows::core::Error::from_hresult(
                    windows::Win32::Foundation::E_INVALIDARG,
                ));
            }
            let duration_ms = reader
                .GetPresentationAttribute(MF_SOURCE_READER_MEDIASOURCE.0 as u32, &MF_PD_DURATION)
                .ok()
                .map(|mut duration| {
                    let value = PropVariantToInt64(&duration).unwrap_or_default();
                    let _ = PropVariantClear(&mut duration);
                    value.max(0) as u64 / 10_000
                })
                .unwrap_or_default();
            Ok(Self {
                reader,
                _runtime: runtime,
                rate,
                channels,
                duration_ms,
                trim_until: None,
            })
        }
    }

    pub(super) fn rate(&self) -> u32 {
        self.rate
    }

    pub(super) fn duration_ms(&self) -> u64 {
        self.duration_ms
    }

    pub(super) fn seek(&mut self, ms: u64) -> Result<()> {
        let target = (ms.min(i64::MAX as u64 / 10_000) * 10_000) as i64;
        let position = PROPVARIANT {
            Anonymous: PROPVARIANT_0 {
                Anonymous: ManuallyDrop::new(PROPVARIANT_0_0 {
                    vt: VT_I8,
                    Anonymous: PROPVARIANT_0_0_0 { hVal: target },
                    ..Default::default()
                }),
            },
        };
        unsafe {
            self.reader.SetCurrentPosition(&GUID::zeroed(), &position)?;
        }
        self.trim_until = Some(target);
        Ok(())
    }

    pub(super) fn decode(&mut self) -> Result<Option<Vec<f64>>> {
        loop {
            let mut flags = 0;
            let mut sample = None;
            let mut timestamp = 0;
            unsafe {
                self.reader.ReadSample(
                    AUDIO,
                    0,
                    None,
                    Some(&mut flags),
                    Some(&mut timestamp),
                    Some(&mut sample),
                )?;
            }
            if flags & MF_SOURCE_READERF_ERROR.0 as u32 != 0 {
                return Err(windows::core::Error::from_hresult(
                    windows::Win32::Foundation::E_FAIL,
                ));
            }
            let Some(sample) = sample else {
                if flags & MF_SOURCE_READERF_ENDOFSTREAM.0 as u32 != 0 {
                    return Ok(None);
                }
                continue;
            };
            let buffer = unsafe { sample.ConvertToContiguousBuffer()? };
            let mut data = ptr::null_mut();
            let mut length = 0;
            unsafe {
                buffer.Lock(&mut data, None, Some(&mut length))?;
            }
            let samples: Vec<f32> = if length == 0 {
                Vec::new()
            } else {
                unsafe { slice::from_raw_parts(data, length as usize) }
                    .chunks_exact(4)
                    .map(|value| f32::from_le_bytes([value[0], value[1], value[2], value[3]]))
                    .collect()
            };
            unsafe {
                buffer.Unlock()?;
            }
            let skip = self.trim_until.map_or(0, |target| {
                let remaining = target.saturating_sub(timestamp).max(0) as u64;
                (remaining
                    .saturating_mul(u64::from(self.rate))
                    .div_ceil(10_000_000) as usize)
                    .saturating_mul(self.channels)
            });
            if skip < samples.len() {
                self.trim_until = None;
                return Ok(Some(stereo(&samples[skip..], self.channels)));
            }
        }
    }
}

fn media_foundation_path(path: &Path) -> Vec<u16> {
    use std::path::{Component, Prefix};

    let wide: Vec<u16> = path.as_os_str().encode_wide().collect();
    let mut name = match path.components().next() {
        Some(Component::Prefix(prefix)) => match prefix.kind() {
            Prefix::VerbatimDisk(_) => wide[4..].to_vec(),
            Prefix::VerbatimUNC(_, _) => [vec![u16::from(b'\\'); 2], wide[8..].to_vec()].concat(),
            _ => wide,
        },
        _ => wide,
    };
    name.push(0);
    name
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn gives_media_foundation_regular_paths_without_losing_unicode() {
        for (verbatim, expected) in [
            (r"\\?\C:\Music\ʎpoqou.m4a", r"C:\Music\ʎpoqou.m4a"),
            (r"\\?\UNC\server\Music\é.wav", r"\\server\Music\é.wav"),
        ] {
            let path = media_foundation_path(Path::new(verbatim));
            assert_eq!(path, expected.encode_utf16().chain([0]).collect::<Vec<_>>());
        }
    }
}
