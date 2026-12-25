//! Reads the history out of what the listener picked: JSON files or Spotify's ZIP.
use std::{
    fs::File,
    io::Read,
    path::{Path, PathBuf},
};

use luft_infrastructure::{ExportPlay, parse_export_file};

const MAX_FILE_BYTES: u64 = 256 * 1024 * 1024;
const MAX_FILES: usize = 400;

#[derive(Default)]
pub(super) struct Picked {
    pub plays: Vec<ExportPlay>,
    pub ignored: u64,
    pub files: usize,
    /// the short export, it names no songs by link
    pub basic: usize,
    pub unreadable: usize,
}

pub(super) fn read(paths: &[PathBuf]) -> Picked {
    let mut picked = Picked::default();
    for path in paths {
        let zipped = path.extension().is_some_and(|extension| extension.eq_ignore_ascii_case("zip"));
        if zipped {
            picked.read_zip(path);
        } else {
            picked.read_json(path);
        }
    }
    picked
}

impl Picked {
    fn read_json(&mut self, path: &Path) {
        match File::open(path).ok().and_then(read_capped) {
            Some(bytes) => self.take(&bytes),
            None => self.unreadable += 1,
        }
    }

    fn read_zip(&mut self, path: &Path) {
        let Some(mut archive) = File::open(path).ok().and_then(|file| zip::ZipArchive::new(file).ok()) else {
            self.unreadable += 1;
            return;
        };
        for index in 0..archive.len() {
            if self.files + self.basic >= MAX_FILES {
                break;
            }
            let Ok(entry) = archive.by_index(index) else {
                continue;
            };
            if !entry.is_file() || !is_history_name(entry.name()) {
                continue;
            }
            match read_capped(entry) {
                Some(bytes) => self.take(&bytes),
                None => self.unreadable += 1,
            }
        }
    }

    fn take(&mut self, bytes: &[u8]) {
        match parse_export_file(bytes) {
            Some(file) if file.basic => self.basic += 1,
            Some(file) => {
                self.files += 1;
                self.ignored += file.ignored;
                self.plays.extend(file.plays);
            }
            None => {}
        }
    }
}

// the size a ZIP states for an entry is not trusted
fn read_capped(source: impl Read) -> Option<Vec<u8>> {
    let mut bytes = Vec::new();
    source.take(MAX_FILE_BYTES + 1).read_to_end(&mut bytes).ok()?;
    (bytes.len() as u64 <= MAX_FILE_BYTES).then_some(bytes)
}

fn is_history_name(path: &str) -> bool {
    let name = path.rsplit(['/', '\\']).next().unwrap_or(path).to_ascii_lowercase();
    name.ends_with(".json")
        && ["streaming_history", "streaminghistory", "endsong"].iter().any(|start| name.starts_with(start))
}

#[cfg(test)]
mod tests {
    use std::io::Write;

    use zip::write::SimpleFileOptions;

    use super::*;

    const SONG: &str = "spotify:track:4uLU6hMCjMI75M1A2tKUQC";

    fn history(minute: u32) -> String {
        format!(r#"[{{"ts":"2021-03-05T17:{minute:02}:11Z","ms_played":215000,"spotify_track_uri":"{SONG}"}}]"#)
    }

    #[test]
    fn history_files_are_told_by_name() {
        assert!(is_history_name("Spotify Extended Streaming History/Streaming_History_Audio_2019-2021_0.json"));
        assert!(is_history_name("MyData\\endsong_3.json"));
        assert!(is_history_name("StreamingHistory_music_0.json"));
        assert!(!is_history_name("Spotify Account Data/Playlist1.json"));
        assert!(!is_history_name("__MACOSX/._Streaming_History_Audio_2021_1.json"));
        assert!(!is_history_name("ReadMeFirst_ExtendedStreamingHistory.pdf"));
    }

    #[test]
    fn a_zip_and_loose_files_are_read_and_the_rest_is_left() {
        let dir = tempfile::tempdir().unwrap();
        let zipped = dir.path().join("my_spotify_data.ZIP");
        let mut archive = zip::ZipWriter::new(File::create(&zipped).unwrap());
        let packed = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
        for (name, content) in [
            ("Spotify Extended Streaming History/Streaming_History_Audio_2021_0.json", history(1)),
            ("Spotify Extended Streaming History/Streaming_History_Video_2021_0.json", history(2)),
            ("Spotify Extended Streaming History/Playlist1.json", history(3)),
            ("Spotify Account Data/StreamingHistory_music_0.json", r#"[{"endTime":"2023-01-05 14:23","msPlayed":1000}]"#.into()),
            ("Spotify Extended Streaming History/Streaming_History_Audio_2022_1.json", "kaputt".into()),
        ] {
            archive.start_file(name, packed).unwrap();
            archive.write_all(content.as_bytes()).unwrap();
        }
        archive.finish().unwrap();
        let loose = dir.path().join("renamed.json");
        std::fs::write(&loose, history(4)).unwrap();
        let broken = dir.path().join("broken.zip");
        std::fs::write(&broken, b"no archive").unwrap();

        let picked = read(&[zipped, loose, broken, dir.path().join("gone.json")]);
        assert_eq!(picked.files, 3);
        assert_eq!(picked.plays.len(), 3);
        assert_eq!(picked.basic, 1);
        assert_eq!(picked.unreadable, 2);
    }
}
