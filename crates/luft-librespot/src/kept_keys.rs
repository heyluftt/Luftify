//! Keeps audio keys across restarts: a song heard before asks nobody,
//! also while Spotify's key service is down.
mod protect;

use std::{
    io::Write,
    path::Path,
    sync::mpsc,
    time::{Duration, UNIX_EPOCH},
};

use librespot::{
    core::{FileId, audio_key::AudioKey},
    playback::{KeptKey, kept_keys, observe_kept_keys, restore_kept_keys},
};
use tracing::{info, warn};

// not in Audio, that folder counts against the cache limit
const FILE: &str = "audio-keys.bin";
const VERSION: u8 = 1;
const ENTRY: usize = 20 + 16 + 8;
// one write per burst of skips
const SAVE_DELAY: Duration = Duration::from_secs(3);

pub(crate) fn attach(cache_dir: &Path) {
    let _ = std::fs::create_dir_all(cache_dir);
    let path = cache_dir.join(FILE);
    let kept = read(&path);
    if !kept.is_empty() {
        info!(adapter = "librespot", phase = "kept-keys", keys = kept.len(), "audio keys of earlier runs continued");
        restore_kept_keys(kept);
    }
    let (changed, changes) = mpsc::sync_channel::<()>(1);
    let saver = std::thread::Builder::new().name("luftify-kept-keys".into()).spawn(move || {
        while changes.recv().is_ok() {
            std::thread::sleep(SAVE_DELAY);
            let _ = changes.try_recv();
            write(&path, &kept_keys());
        }
    });
    if saver.is_ok() {
        observe_kept_keys(move || {
            let _ = changed.try_send(());
        });
    }
}

fn read(path: &Path) -> Vec<KeptKey> {
    let stored = std::fs::read(path).ok();
    if let Some(kept) = stored.as_deref().and_then(unseal) {
        return kept;
    }
    let previous = std::fs::read(path.with_extension("bak")).ok().as_deref().and_then(unseal);
    if let Some(kept) = previous {
        warn!(adapter = "librespot", phase = "kept-keys", "stored audio keys could not be read; using the previous copy");
        return kept;
    }
    if stored.is_some() {
        warn!(adapter = "librespot", phase = "kept-keys", "stored audio keys could not be read; starting without them");
    }
    Vec::new()
}

fn unseal(stored: &[u8]) -> Option<Vec<KeptKey>> {
    protect::open(stored).and_then(|plain| decode(&plain))
}

fn write(path: &Path, kept: &[KeptKey]) {
    let Some(sealed) = protect::seal(&encode(kept)) else {
        return;
    };
    let draft = path.with_extension("tmp");
    let written = write_synced(&draft, &sealed).and_then(|()| {
        // a broken file must not replace the good copy
        if std::fs::read(path).ok().as_deref().and_then(unseal).is_some() {
            std::fs::rename(path, path.with_extension("bak"))?;
        }
        std::fs::rename(&draft, path)
    });
    if let Err(error) = written {
        warn!(adapter = "librespot", phase = "kept-keys", %error, "audio keys could not be stored");
    }
}

fn write_synced(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let mut file = std::fs::File::create(path)?;
    file.write_all(bytes)?;
    file.sync_all()
}

fn encode(kept: &[KeptKey]) -> Vec<u8> {
    let mut plain = Vec::with_capacity(1 + kept.len() * ENTRY);
    plain.push(VERSION);
    for kept in kept {
        let used_ms = kept.used.duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64;
        plain.extend_from_slice(&kept.file.0);
        plain.extend_from_slice(&kept.key.0);
        plain.extend_from_slice(&used_ms.to_le_bytes());
    }
    plain
}

fn decode(plain: &[u8]) -> Option<Vec<KeptKey>> {
    let (&version, entries) = plain.split_first()?;
    if version != VERSION || entries.len() % ENTRY != 0 {
        return None;
    }
    let kept = entries.chunks_exact(ENTRY).map(|entry| {
        let (mut key, mut used_ms) = ([0; 16], [0; 8]);
        key.copy_from_slice(&entry[20..36]);
        used_ms.copy_from_slice(&entry[36..]);
        KeptKey {
            file: FileId::from_raw(&entry[..20]),
            key: AudioKey(key),
            used: UNIX_EPOCH + Duration::from_millis(u64::from_le_bytes(used_ms)),
        }
    });
    Some(kept.collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample() -> Vec<KeptKey> {
        let used = UNIX_EPOCH + Duration::from_millis(1_798_000_000_123);
        vec![
            KeptKey { file: FileId([3; 20]), key: AudioKey([0xA7; 16]), used },
            KeptKey { file: FileId([4; 20]), key: AudioKey([0x5C; 16]), used: used + Duration::from_secs(60) },
        ]
    }

    #[test]
    fn keys_keep_their_form_and_other_bytes_are_refused() {
        let plain = encode(&sample());
        assert_eq!(decode(&plain), Some(sample()));
        assert_eq!(decode(&encode(&[])), Some(Vec::new()));
        assert_eq!(decode(&plain[..plain.len() - 1]), None);
        assert_eq!(decode(&[VERSION + 1]), None);
        assert_eq!(decode(&[]), None);
    }

    #[cfg(windows)]
    #[test]
    fn stored_keys_come_back_and_are_not_readable_in_the_file() {
        let dir = std::env::temp_dir().join(format!("luftify-kept-keys-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join(FILE);
        assert!(read(&path).is_empty());

        write(&path, &sample());
        let stored = std::fs::read(&path).unwrap();
        assert!(!stored.windows(16).any(|part| part == [0xA7; 16]));
        assert_eq!(read(&path), sample());
        assert!(!path.with_extension("tmp").exists());

        write(&path, &sample()[..1]);
        assert_eq!(read(&path), sample()[..1]);

        std::fs::write(&path, &stored[..stored.len() / 2]).unwrap();
        assert_eq!(read(&path), sample());
        std::fs::remove_file(&path).unwrap();
        assert_eq!(read(&path), sample());

        std::fs::write(&path, protect::seal(b"something else").unwrap()).unwrap();
        write(&path, &sample()[..1]);
        assert_eq!(read(&path), sample()[..1]);
        std::fs::write(&path, b"").unwrap();
        assert_eq!(read(&path), sample());

        std::fs::write(path.with_extension("bak"), b"").unwrap();
        assert!(read(&path).is_empty());
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
