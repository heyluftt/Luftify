use std::{
    collections::{HashMap, HashSet, VecDeque},
    hash::{DefaultHasher, Hash, Hasher},
    sync::{
        Mutex,
        atomic::{AtomicUsize, Ordering},
    },
};

use luft_core::MediaItem;
use luft_infrastructure::{Database, DatabaseHandle};
use luft_librespot::{QueueMemory, unnamed_items};
use serde::{Deserialize, Serialize};

const ORDER_KEY: &str = "spotify.playback.order.v1";

static RESTORING: AtomicUsize = AtomicUsize::new(0);
static WRITTEN: Mutex<Option<u64>> = Mutex::new(None);

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ContextOrder {
    context_uri: String,
    uris: Vec<String>,
}

/// half restored queue isnt saved meanwhile
pub(super) struct Restoring;

pub(super) fn start_restoring() -> Restoring {
    RESTORING.fetch_add(1, Ordering::AcqRel);
    Restoring
}

pub(super) fn restoring() -> bool {
    RESTORING.load(Ordering::Acquire) > 0
}

impl Drop for Restoring {
    fn drop(&mut self) {
        RESTORING.fetch_sub(1, Ordering::AcqRel);
    }
}

pub(super) async fn save_order(database: &Database, memory: &QueueMemory) {
    let Some(context_uri) = memory.context_uri.clone().filter(|_| !memory.context_uris.is_empty()) else {
        return;
    };
    let mut hasher = DefaultHasher::new();
    (&context_uri, &memory.context_uris).hash(&mut hasher);
    let hash = Some(hasher.finish());
    if *WRITTEN.lock().unwrap_or_else(|lock| lock.into_inner()) == hash {
        return;
    }
    let order = ContextOrder { context_uri, uris: memory.context_uris.clone() };
    if database.cache_persistent(ORDER_KEY, "librespot", &order).await.is_ok() {
        *WRITTEN.lock().unwrap_or_else(|lock| lock.into_inner()) = hash;
    }
}

pub(super) async fn in_saved_order(
    database: &DatabaseHandle,
    context_uri: &str,
    stored: Vec<MediaItem>,
) -> Vec<MediaItem> {
    let Ok(database) = database.get().await else {
        return stored;
    };
    let saved: Option<ContextOrder> = database.cached(ORDER_KEY).await.ok().flatten();
    match saved.filter(|saved| saved.context_uri == context_uri) {
        Some(saved) if stored.is_empty() => unnamed_items(&saved.uris),
        Some(saved) => arrange(&saved.uris, stored),
        None => stored,
    }
}

/// new songs go last, unless it was newest first anyway
fn arrange(saved: &[String], newest_first: Vec<MediaItem>) -> Vec<MediaItem> {
    let in_saved: HashSet<&str> = saved.iter().map(String::as_str).collect();
    let in_list: HashSet<&str> = newest_first.iter().map(|item| item.uri.as_str()).collect();
    let same = newest_first
        .iter()
        .map(|item| item.uri.as_str())
        .filter(|uri| in_saved.contains(uri))
        .eq(saved.iter().map(String::as_str).filter(|uri| in_list.contains(uri)));
    if same {
        return newest_first;
    }
    let mut by_uri: HashMap<String, VecDeque<usize>> = HashMap::new();
    for (index, item) in newest_first.iter().enumerate() {
        by_uri.entry(item.uri.clone()).or_default().push_back(index);
    }
    let mut items: Vec<Option<MediaItem>> = newest_first.into_iter().map(Some).collect();
    let mut arranged: Vec<MediaItem> = saved
        .iter()
        .filter_map(|uri| by_uri.get_mut(uri)?.pop_front())
        .filter_map(|index| items[index].take())
        .collect();
    arranged.extend(items.into_iter().flatten());
    arranged
}

#[cfg(test)]
mod tests {
    use super::*;

    fn arranged(saved: &[&str], stored: &[&str]) -> Vec<String> {
        let owned = |uris: &[&str]| uris.iter().map(|uri| format!("spotify:track:{uri}")).collect::<Vec<_>>();
        arrange(&owned(saved), unnamed_items(&owned(stored)))
            .into_iter()
            .map(|item| item.uri.replace("spotify:track:", ""))
            .collect()
    }

    #[test]
    fn a_sorted_playlist_keeps_its_order() {
        assert_eq!(arranged(&["a", "b", "c"], &["c", "a", "b"]), ["a", "b", "c"]);
        assert_eq!(arranged(&["a", "gone", "c", "a"], &["new", "c", "a", "a"]), ["a", "c", "a", "new"]);
    }

    #[test]
    fn newest_first_keeps_new_songs_on_top() {
        assert_eq!(arranged(&["b", "a"], &["new", "b", "a"]), ["new", "b", "a"]);
        assert_eq!(arranged(&[], &["b", "a"]), ["b", "a"]);
    }
}
