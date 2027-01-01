//! Song details for the whole app: playlists, albums, artists, liked songs,
//! search and the queue all ask here.
//!
//! 1. A song once known is remembered for the session, across playlists.
//! 2. Unknown songs are asked for in batches: librespot asks `extended-metadata`
//!    for one track at a time, the Spotify apps put many into one request.
//! 3. What a batch does not answer goes to the single lookup as before.
//! 4. Songs Spotify has no details for (removed, region locked) are not
//!    asked again for a while; otherwise every opening of a playlist with a
//!    few of them waits for the same empty answers.
use std::{
    collections::{HashMap, HashSet},
    sync::{LazyLock, Mutex},
    time::{Duration, Instant},
};

use librespot::{
    core::Session,
    metadata::Track,
    protocol::{
        extended_metadata::{BatchedEntityRequest, BatchedExtensionResponse, EntityRequest, ExtensionQuery},
        extension_kind::ExtensionKind,
        metadata::{Episode as EpisodeMessage, Track as TrackMessage},
    },
};
use luft_core::MediaItem;
use protobuf::{EnumOrUnknown, Message};
use tokio::task::JoinSet;
use tracing::{info, warn};

use crate::{
    metadata::{is_dead, is_placeholder_title, item_from_episode_message, item_from_track, load_metadata_resilient},
    request_budget::background_turn,
};

/// Songs per request; the Spotify clients send batches of this size.
const BATCH: usize = 100;
/// Two batches at once: a large playlist is quick without flooding Spotify.
const BATCH_PARALLEL: usize = 2;
const BATCH_TIMEOUT: Duration = Duration::from_secs(12);
const RETRY_TIMEOUT: Duration = Duration::from_secs(8);
const RETRY_PAUSE: Duration = Duration::from_millis(1_200);
/// Songs remembered for the session (about 15–20 MB at most). When full,
/// known songs stay and new ones are simply looked up again.
const KNOWN_MAX: usize = 30_000;
/// Single lookups for what batches left out, a few at a time.
const SINGLE_PARALLEL: usize = 8;
const SINGLE_TIMEOUT: Duration = Duration::from_secs(6);
const SINGLE_SONGS_MAX: usize = 8;

/// How long a song without an answer rests before it is asked again.
const UNANSWERED_REST: Duration = Duration::from_secs(30 * 60);
// nur im Paket gefehlt, einzeln noch nicht gefragt
const SHORT_REST: Duration = Duration::from_secs(3 * 60);
const UNANSWERED_MAX: usize = 10_000;

static KNOWN: LazyLock<Mutex<HashMap<String, MediaItem>>> = LazyLock::new(Mutex::default);
static UNANSWERED: LazyLock<Mutex<HashMap<String, Instant>>> = LazyLock::new(Mutex::default);
// Spotify answered, but has nothing for these
static GONE: LazyLock<Mutex<HashSet<String>>> = LazyLock::new(Mutex::default);

pub(crate) fn is_gone(uri: &str) -> bool {
    GONE.lock().is_ok_and(|gone| gone.contains(uri))
}

fn mark_gone<'a>(uris: impl IntoIterator<Item = &'a String>) {
    if let Ok(mut gone) = GONE.lock() {
        gone.extend(uris.into_iter().cloned());
    }
}

fn back_again<'a>(uris: impl IntoIterator<Item = &'a String>) {
    if let Ok(mut gone) = GONE.lock() && !gone.is_empty() {
        for uri in uris {
            gone.remove(uri);
        }
    }
}

pub(crate) fn resting(uri: &str) -> bool {
    UNANSWERED.lock().ok().and_then(|map| map.get(uri).copied()).is_some_and(|until| Instant::now() < until)
}

fn rest(uris: &[String], length: Duration) {
    let Ok(mut map) = UNANSWERED.lock() else { return };
    let now = Instant::now();
    if map.len() + uris.len() > UNANSWERED_MAX {
        map.retain(|_, until| now < *until);
    }
    for uri in uris {
        if map.len() >= UNANSWERED_MAX { break; }
        map.insert(uri.clone(), now + length);
    }
}

fn is_track(uri: &str) -> bool {
    uri.strip_prefix("spotify:track:").is_some_and(is_id)
}

fn is_episode(uri: &str) -> bool {
    uri.strip_prefix("spotify:episode:").is_some_and(is_id)
}

fn is_id(id: &str) -> bool {
    id.len() == 22 && id.bytes().all(|b| b.is_ascii_alphanumeric())
}

/// The song itself, without what belongs to one place it appears in.
fn catalog_entry(item: &MediaItem) -> MediaItem {
    MediaItem { added_at: None, playlist_entry_id: None, added_by: None, play_count: None, ..item.clone() }
}

/// A remembered song, if any.
pub(crate) fn known(uri: &str) -> Option<MediaItem> {
    KNOWN.lock().ok()?.get(uri).cloned()
}

/// Remembers complete song details, e.g. from a stored playlist or a fresh answer.
pub(crate) fn remember<'a>(items: impl IntoIterator<Item = &'a MediaItem>) {
    let (dead, items): (Vec<_>, Vec<_>) = items.into_iter().partition(|item| is_dead(item));
    back_again(items.iter().filter(|item| item.playable && !is_placeholder_title(&item.title, &item.uri)).map(|item| &item.uri));
    let Ok(mut known) = KNOWN.lock() else { return };
    // an old playlist copy may be behind
    mark_gone(dead.iter().map(|item| &item.uri).filter(|uri| !known.contains_key(*uri)));
    for item in items {
        if !is_track(&item.uri) || is_placeholder_title(&item.title, &item.uri) {
            continue;
        }
        if known.len() >= KNOWN_MAX && !known.contains_key(&item.uri) {
            continue;
        }
        known.insert(item.uri.clone(), catalog_entry(item));
    }
}

/// A few remembered songs, e.g. to try something on real tracks.
pub(crate) fn sample(count: usize) -> Vec<String> {
    let Ok(known) = KNOWN.lock() else { return Vec::new() };
    let mut uris: Vec<String> = known.keys().cloned().collect();
    uris.sort();
    uris.truncate(count);
    uris
}

/// The artists that appear most often among the remembered songs, most first.
pub(crate) fn top_artists(limit: usize) -> Vec<String> {
    let Ok(known) = KNOWN.lock() else { return Vec::new() };
    let mut counts: HashMap<&str, usize> = HashMap::new();
    for item in known.values() {
        for uri in item.creators.iter().filter_map(|creator| creator.uri.as_deref()) {
            if uri.starts_with("spotify:artist:") {
                *counts.entry(uri).or_default() += 1;
            }
        }
    }
    let mut ranked: Vec<(&str, usize)> = counts.into_iter().collect();
    ranked.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(b.0)));
    ranked.into_iter().take(limit).map(|(uri, _)| uri.to_string()).collect()
}

/// Raw answers for other kinds (artists, albums), asked in batches like songs.
pub(crate) async fn entities(session: &Session, kind: ExtensionKind, uris: &[String]) -> Vec<(String, Vec<u8>)> {
    let mut chunks = uris.chunks(BATCH).map(<[String]>::to_vec).collect::<Vec<_>>().into_iter();
    let mut running = JoinSet::new();
    let mut found = Vec::new();
    loop {
        while running.len() < BATCH_PARALLEL && let Some(chunk) = chunks.next() {
            let session = session.clone();
            running.spawn(async move { raw_batch(&session, kind, &chunk).await });
        }
        let Some(done) = running.join_next().await else { break };
        if let Ok(Some(answers)) = done {
            found.extend(answers);
        }
    }
    found
}

async fn raw_batch(session: &Session, kind: ExtensionKind, uris: &[String]) -> Option<Vec<(String, Vec<u8>)>> {
    let response = ask(session, kind, uris).await?;
    Some(response.extended_metadata.iter()
        .flat_map(|array| array.extension_data.iter())
        .filter_map(|entry| Some((entry.entity_uri.clone(), entry.extension_data.as_ref()?.value.clone())))
        .collect())
}

async fn ask(session: &Session, kind: ExtensionKind, uris: &[String]) -> Option<BatchedExtensionResponse> {
    let request = BatchedEntityRequest {
        entity_request: uris.iter().map(|uri| EntityRequest {
            entity_uri: uri.clone(),
            query: vec![ExtensionQuery { extension_kind: EnumOrUnknown::new(kind), ..Default::default() }],
            ..Default::default()
        }).collect(),
        ..Default::default()
    };
    for (attempt, limit) in [BATCH_TIMEOUT, RETRY_TIMEOUT].into_iter().enumerate() {
        if attempt > 0 {
            tokio::time::sleep(RETRY_PAUSE).await;
        }
        background_turn().await;
        let started = Instant::now();
        let error = match tokio::time::timeout(limit, session.spclient().get_extended_metadata(request.clone())).await {
            Ok(Ok(response)) => return Some(response),
            Ok(Err(error)) => error.to_string(),
            Err(_) => "timed out".to_string(),
        };
        warn!(
            adapter = "librespot",
            phase = "metadata-batch",
            error = %error,
            attempt = attempt + 1,
            entries = uris.len(),
            elapsed_ms = started.elapsed().as_millis(),
            "metadata batch was not answered"
        );
    }
    None
}

/// Details for the given songs in their order; songs nobody could answer are left out.
pub(crate) async fn tracks_in_order(session: &Session, uris: &[String]) -> Vec<MediaItem> {
    let found = tracks(session, uris).await;
    uris.iter().filter_map(|uri| found.get(uri).cloned()).collect()
}

// no answer at all, worth asking later
pub(crate) fn went_unanswered(asked: &[String], found: &[MediaItem]) -> bool {
    asked.iter().any(|uri| is_track(uri) && !resting(uri) && !found.iter().any(|item| &item.uri == uri))
}

/// Details for the given songs, keyed by URI: remembered first, then batches, then one by one.
pub(crate) async fn tracks(session: &Session, uris: &[String]) -> HashMap<String, MediaItem> {
    let mut found = HashMap::with_capacity(uris.len());
    let mut missing = Vec::new();
    for uri in uris {
        if found.contains_key(uri) {
            continue;
        }
        match known(uri) {
            Some(item) => { found.insert(uri.clone(), item); }
            None if resting(uri) => {}
            None => missing.push(uri.clone()),
        }
    }
    missing.sort();
    missing.dedup();
    if missing.is_empty() {
        return found;
    }
    missing.retain(|uri| !uri.starts_with("spotify:local:"));
    let (songs, others): (Vec<String>, Vec<String>) = missing.into_iter().partition(|uri| is_track(uri));
    let (episodes, others): (Vec<String>, Vec<String>) = others.into_iter().partition(|uri| is_episode(uri));
    found.extend(load_episodes(session, &episodes).await);
    let (batched, answered) = load_batches(session, songs.clone()).await;
    remember(batched.values());
    found.extend(batched);
    let mut leftovers: Vec<String> = songs.into_iter().filter(|uri| !found.contains_key(uri)).collect();
    let later = leftovers.split_off(leftovers.len().min(SINGLE_SONGS_MAX));
    let alone = leftovers.iter().chain(&others).cloned().collect();
    let singles = load_singles(session, alone).await;
    remember(singles.values());
    // Only when Spotify did answer: a lost connection must not mark songs as missing.
    if answered {
        leftovers.retain(|uri| !singles.contains_key(uri));
        rest(&leftovers, UNANSWERED_REST);
        mark_gone(&leftovers);
        rest(&later, SHORT_REST);
    }
    found.extend(singles);
    found
}

async fn load_episodes(session: &Session, uris: &[String]) -> HashMap<String, MediaItem> {
    let mut found = HashMap::with_capacity(uris.len());
    for chunk in uris.chunks(BATCH) {
        let Some(answers) = raw_batch(session, ExtensionKind::EPISODE_V4, chunk).await else { break };
        let (named, missing) = sort_episodes(chunk, &answers);
        rest(&missing, UNANSWERED_REST);
        mark_gone(&missing);
        remember(named.values());
        found.extend(named);
    }
    found
}

fn sort_episodes(asked: &[String], answers: &[(String, Vec<u8>)]) -> (HashMap<String, MediaItem>, Vec<String>) {
    let named: HashMap<String, MediaItem> = answers.iter()
        .filter_map(|(uri, bytes)| Some((uri.clone(), item_from_episode_message(uri, &EpisodeMessage::parse_from_bytes(bytes).ok()?))))
        .filter(|(uri, item)| !is_placeholder_title(&item.title, uri))
        .collect();
    let missing = asked.iter().filter(|uri| !named.contains_key(*uri)).cloned().collect();
    (named, missing)
}

/// batches only, nothing remembered. None: no answer
pub(crate) async fn tracks_in_passing(session: &Session, uris: &[String]) -> Option<HashMap<String, MediaItem>> {
    let mut found = HashMap::with_capacity(uris.len());
    let mut missing = Vec::new();
    for uri in uris {
        match known(uri) {
            Some(item) => { found.insert(uri.clone(), item); }
            None if is_track(uri) => missing.push(uri.clone()),
            None => {}
        }
    }
    missing.sort();
    missing.dedup();
    if !missing.is_empty() {
        let (batched, answered) = load_batches(session, missing).await;
        if !answered {
            return None;
        }
        found.extend(batched);
    }
    Some(found)
}

/// The songs a batch answered, and whether every batch got an answer at all.
async fn load_batches(session: &Session, uris: Vec<String>) -> (HashMap<String, MediaItem>, bool) {
    let mut found = HashMap::with_capacity(uris.len());
    if uris.is_empty() {
        return (found, false);
    }
    let mut answered = true;
    let asked = uris.len();
    let mut chunks = uris.chunks(BATCH).map(<[String]>::to_vec).collect::<Vec<_>>().into_iter();
    let mut running = JoinSet::new();
    loop {
        while running.len() < BATCH_PARALLEL && let Some(chunk) = chunks.next() {
            let session = session.clone();
            running.spawn(async move { load_batch(&session, &chunk).await });
        }
        let Some(done) = running.join_next().await else { break };
        match done {
            Ok(Some(items)) => found.extend(items),
            // refused twice, let the running one finish
            _ => { answered = false; chunks = Vec::new().into_iter(); }
        }
    }
    info!(adapter = "librespot", phase = "metadata-batch", asked, answered = found.len(), "song details loaded in batches");
    (found, answered)
}

async fn load_batch(session: &Session, uris: &[String]) -> Option<Vec<(String, MediaItem)>> {
    ask(session, ExtensionKind::TRACK_V4, uris).await.map(|response| read_tracks(&response))
}

fn read_tracks(response: &BatchedExtensionResponse) -> Vec<(String, MediaItem)> {
    response.extended_metadata.iter()
        .flat_map(|array| array.extension_data.iter())
        .filter_map(|entry| {
            let data = entry.extension_data.as_ref()?;
            let message = TrackMessage::parse_from_bytes(&data.value).ok()?;
            let track = Track::try_from(&message).ok()?;
            let item = item_from_track(&entry.entity_uri, &track);
            (!is_placeholder_title(&item.title, &item.uri)).then(|| (entry.entity_uri.clone(), item))
        })
        .collect()
}

async fn load_singles(session: &Session, uris: Vec<String>) -> HashMap<String, MediaItem> {
    let mut found = HashMap::with_capacity(uris.len());
    let mut pending = uris.into_iter();
    let mut running = JoinSet::new();
    loop {
        while running.len() < SINGLE_PARALLEL && let Some(uri) = pending.next() {
            let session = session.clone();
            running.spawn(async move {
                background_turn().await;
                let item = tokio::time::timeout(SINGLE_TIMEOUT, load_metadata_resilient(&session, &uri, 2)).await.ok().flatten();
                (uri, item)
            });
        }
        let Some(done) = running.join_next().await else { break };
        if let Ok((uri, Some(item))) = done {
            found.insert(uri, item);
        }
    }
    found
}

#[cfg(test)]
mod tests {
    use super::*;
    use luft_core::{MediaItemType, MediaSource};

    fn item(uri: &str, title: &str) -> MediaItem {
        MediaItem {
            uri: uri.into(), source: MediaSource::Spotify, item_type: MediaItemType::Track, title: title.into(),
            creators: Vec::new(), album_name: None, album_uri: None, duration_ms: None, play_count: Some(3),
            cover_uri: None, canvas_url: None, added_at: Some("2026-10-01".into()), playlist_entry_id: Some("e1".into()),
            added_by: None, explicit: false, playable: true,
        }
    }

    #[test]
    fn only_plain_track_uris_are_batched() {
        assert!(is_track("spotify:track:4uLU6hMCjMI75M1A2tKUQC"));
        assert!(!is_track("spotify:episode:4uLU6hMCjMI75M1A2tKUQC"));
        assert!(!is_track("spotify:local:artist:album:title:180"));
        assert!(!is_track("spotify:track:short"));
    }

    #[test]
    fn remembered_songs_drop_what_belongs_to_one_playlist() {
        remember([&item("spotify:track:aaaaaaaaaaaaaaaaaaaaa1", "Nachtbus"), &item("spotify:track:aaaaaaaaaaaaaaaaaaaaa2", "Titel wird geladen…")]);
        let known = known("spotify:track:aaaaaaaaaaaaaaaaaaaaa1").expect("remembered");
        assert_eq!(known.title, "Nachtbus");
        assert!(known.added_at.is_none() && known.playlist_entry_id.is_none() && known.play_count.is_none());
        assert!(super::known("spotify:track:aaaaaaaaaaaaaaaaaaaaa2").is_none(), "placeholders are never remembered");
    }

    #[test]
    fn top_artists_count_every_remembered_song() {
        let mut one = item("spotify:track:bbbbbbbbbbbbbbbbbbbbb1", "Eins");
        one.creators = vec![luft_core::MediaCreator { name: "Zed".into(), uri: Some("spotify:artist:zzzzzzzzzzzzzzzzzzzzz1".into()) }];
        let mut two = item("spotify:track:bbbbbbbbbbbbbbbbbbbbb2", "Zwei");
        two.creators = one.creators.clone();
        remember([&one, &two]);
        // Other tests share the memory, so only check that the artist ranks.
        assert!(top_artists(50).contains(&"spotify:artist:zzzzzzzzzzzzzzzzzzzzz1".to_string()));
    }

    #[test]
    fn songs_without_an_answer_rest() {
        let uri = "spotify:track:aaaaaaaaaaaaaaaaaaaaa3".to_string();
        assert!(!resting(&uri));
        assert!(went_unanswered(std::slice::from_ref(&uri), &[]));
        assert!(!went_unanswered(std::slice::from_ref(&uri), &[item(&uri, "Da")]));
        rest(std::slice::from_ref(&uri), UNANSWERED_REST);
        assert!(resting(&uri));
        assert!(!went_unanswered(std::slice::from_ref(&uri), &[]));
        rest(std::slice::from_ref(&uri), Duration::ZERO);
        assert!(!resting(&uri));
    }

    #[test]
    fn a_gone_song_comes_back_once_it_has_a_title() {
        let uri = "spotify:track:aaaaaaaaaaaaaaaaaaaaa4";
        assert!(!is_gone(uri));
        let mut stored = item(uri, "Titel wird geladen…");
        remember([&stored]);
        assert!(!is_gone(uri), "still loading is not gone");
        stored.playable = false;
        remember([&stored]);
        assert!(is_gone(uri));
        assert!(!crate::metadata::loading_item(uri).playable);
        remember([&item(uri, "Wieder da")]);
        assert!(!is_gone(uri));
        remember([&stored]);
        assert!(!is_gone(uri), "an older copy does not count");
    }

    #[test]
    fn episodes_without_a_name_are_missing() {
        let uris = ["spotify:episode:aaaaaaaaaaaaaaaaaaaaa1", "spotify:episode:aaaaaaaaaaaaaaaaaaaaa2"].map(String::from);
        let mut message = EpisodeMessage::new();
        message.set_name("Folge 1".into());
        message.set_duration(60_000);
        let (named, missing) = sort_episodes(&uris, &[(uris[0].clone(), message.write_to_bytes().unwrap())]);
        assert_eq!(named[&uris[0]].title, "Folge 1");
        assert_eq!(named[&uris[0]].duration_ms, Some(60_000));
        assert_eq!(missing, [uris[1].clone()]);
    }

    #[test]
    fn an_empty_answer_reads_as_nothing() {
        assert!(read_tracks(&BatchedExtensionResponse::new()).is_empty());
    }
}
