//! Keys received in this session: a song heard again asks nobody.
//! The app keeps them across restarts (`observe_kept_keys`, `restore_kept_keys`).
use std::{
    cmp::Reverse,
    collections::HashMap,
    sync::{LazyLock, Mutex, OnceLock},
    time::{Duration, SystemTime},
};

use librespot_core::{FileId, audio_key::AudioKey};

/// A key is 16 bytes, so this stays small.
const MAX_KEYS: usize = 8192;
// unused this long: not restored
const KEEP: Duration = Duration::from_secs(60 * 24 * 60 * 60);
// replays within this are not worth a save
const TOUCH: Duration = Duration::from_secs(60 * 60);

/// key plus its last use
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct KeptKey {
    pub file: FileId,
    pub key: AudioKey,
    pub used: SystemTime,
}

#[derive(Default)]
struct Memory(HashMap<FileId, (AudioKey, SystemTime)>);

impl Memory {
    // bool: worth telling the app
    fn known(&mut self, file: FileId, now: SystemTime) -> Option<(AudioKey, bool)> {
        let (key, used) = self.0.get_mut(&file)?;
        let news = now.duration_since(*used).is_ok_and(|since| since >= TOUCH);
        if news {
            *used = now;
        }
        Some((*key, news))
    }

    fn remember(&mut self, file: FileId, key: AudioKey, now: SystemTime) {
        if self.0.len() >= MAX_KEYS && !self.0.contains_key(&file) {
            let oldest = self.0.iter().min_by_key(|(_, (_, used))| *used).map(|(file, _)| *file);
            if let Some(oldest) = oldest {
                self.0.remove(&oldest);
            }
        }
        self.0.insert(file, (key, now));
    }

    fn forget(&mut self, file: FileId) -> bool {
        self.0.remove(&file).is_some()
    }

    // keys learned in this run win
    fn restore(&mut self, kept: impl IntoIterator<Item = KeptKey>, now: SystemTime) {
        let fresh = |kept: &KeptKey| now.duration_since(kept.used).map_or(true, |since| since < KEEP);
        let mut kept: Vec<KeptKey> = kept.into_iter().filter(fresh).collect();
        kept.sort_by_key(|kept| Reverse(kept.used));
        for kept in kept {
            if self.0.len() >= MAX_KEYS {
                break;
            }
            self.0.entry(kept.file).or_insert((kept.key, kept.used.min(now)));
        }
    }

    fn kept(&self) -> Vec<KeptKey> {
        self.0.iter().map(|(&file, &(key, used))| KeptKey { file, key, used }).collect()
    }
}

type Observer = Box<dyn Fn() + Send + Sync>;

static KEYS: LazyLock<Mutex<Memory>> = LazyLock::new(Mutex::default);
static OBSERVER: OnceLock<Observer> = OnceLock::new();

fn keys() -> std::sync::MutexGuard<'static, Memory> {
    KEYS.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

// outside the lock, the observer reads the keys
fn announce() {
    if let Some(observer) = OBSERVER.get() {
        observer();
    }
}

/// set once per process
pub fn observe_kept_keys(observer: impl Fn() + Send + Sync + 'static) {
    let _ = OBSERVER.set(Box::new(observer));
}

pub fn kept_keys() -> Vec<KeptKey> {
    keys().kept()
}

pub fn restore_kept_keys(kept: impl IntoIterator<Item = KeptKey>) {
    keys().restore(kept, SystemTime::now());
}

pub(crate) fn known(file: FileId) -> Option<AudioKey> {
    let (key, news) = keys().known(file, SystemTime::now())?;
    if news {
        announce();
    }
    Some(key)
}

pub(crate) fn remember(file: FileId, key: AudioKey) {
    keys().remember(file, key, SystemTime::now());
    announce();
}

// next try asks Spotify again
pub(crate) fn forget(file: FileId) {
    let forgotten = keys().forget(file);
    if forgotten {
        announce();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keys_are_remembered_per_file() {
        let file = FileId([7; 20]);
        assert!(known(file).is_none());
        remember(file, AudioKey([1; 16]));
        assert_eq!(known(file), Some(AudioKey([1; 16])));
    }

    const DAY: Duration = Duration::from_secs(24 * 60 * 60);

    fn file(number: usize) -> FileId {
        let mut raw = [0; 20];
        raw[..8].copy_from_slice(&(number as u64).to_le_bytes());
        FileId(raw)
    }

    fn kept(number: usize, used: SystemTime) -> KeptKey {
        KeptKey { file: file(number), key: AudioKey([number as u8; 16]), used }
    }

    #[test]
    fn luftify_stored_keys_come_back_unless_long_unused() {
        let now = SystemTime::UNIX_EPOCH + 1000 * DAY;
        let mut memory = Memory::default();
        memory.remember(file(3), AudioKey([9; 16]), now);
        memory.restore([kept(1, now - 59 * DAY), kept(2, now - 61 * DAY), kept(3, now - DAY), kept(4, now + DAY)], now);

        assert_eq!(memory.known(file(1), now), Some((AudioKey([1; 16]), true)));
        assert_eq!(memory.known(file(2), now), None);
        assert_eq!(memory.known(file(3), now), Some((AudioKey([9; 16]), false)));
        // clock was set back
        assert_eq!(memory.known(file(4), now + TOUCH), Some((AudioKey([4; 16]), true)));
    }

    #[test]
    fn luftify_a_replay_is_news_only_after_a_while() {
        let now = SystemTime::UNIX_EPOCH + 1000 * DAY;
        let mut memory = Memory::default();
        memory.remember(file(1), AudioKey([1; 16]), now);
        assert_eq!(memory.known(file(1), now + TOUCH / 2), Some((AudioKey([1; 16]), false)));
        assert_eq!(memory.known(file(1), now + TOUCH), Some((AudioKey([1; 16]), true)));
        assert_eq!(memory.kept(), vec![KeptKey { file: file(1), key: AudioKey([1; 16]), used: now + TOUCH }]);
    }

    #[test]
    fn luftify_a_full_memory_drops_the_key_unused_longest() {
        let start = SystemTime::UNIX_EPOCH + 1000 * DAY;
        let second = Duration::from_secs(1);
        let mut memory = Memory::default();
        for number in 0..MAX_KEYS {
            memory.remember(file(number), AudioKey([0; 16]), start + second * number as u32);
        }
        let later = start + DAY;
        assert!(memory.known(file(0), later).is_some());
        memory.remember(file(MAX_KEYS), AudioKey([0; 16]), later);

        assert_eq!(memory.0.len(), MAX_KEYS);
        assert!(memory.known(file(0), later).is_some());
        assert!(memory.known(file(1), later).is_none());
        assert!(memory.known(file(MAX_KEYS), later).is_some());

        let mut restored = Memory::default();
        restored.restore((0..MAX_KEYS + 5).map(|number| kept(number, start + second * number as u32)), later);
        assert_eq!(restored.0.len(), MAX_KEYS);
        assert!(restored.known(file(4), later).is_none());
        assert!(restored.known(file(5), later).is_some());
    }

    #[test]
    fn luftify_a_forgotten_key_is_asked_again() {
        let file = FileId([8; 20]);
        remember(file, AudioKey([2; 16]));
        assert!(kept_keys().iter().any(|kept| kept.file == file));
        forget(file);
        assert!(known(file).is_none());
        assert!(!kept_keys().iter().any(|kept| kept.file == file));
    }
}
