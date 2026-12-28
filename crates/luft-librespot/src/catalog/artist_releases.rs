//! New releases from the artists the listener plays, filled up with the ones
//! in the library. The Web API search for new albums is refused for this
//! client (429), so this asks the same internal metadata the artist and album
//! pages use, in batches.
use std::{
    collections::{HashMap, HashSet},
    sync::{LazyLock, Mutex},
    time::{Duration, Instant},
};

use librespot::{
    core::Session,
    metadata::{Album, Artist},
    protocol::{
        extension_kind::ExtensionKind,
        metadata::{Album as AlbumMessage, Artist as ArtistMessage},
    },
};
use luft_core::{ArtistRelease, ArtistReleaseType};
use protobuf::Message;
use tracing::info;

use crate::{artist::release_from_album, metadata_batch};

use super::release_ranking::{Found, ReleaseTaste, rank};

const HEARD_ARTISTS: usize = 140;
const LIBRARY_ARTISTS: usize = 60;
const UNHEARD_ARTISTS: usize = 80;
/// Newest releases looked at per artist and kind (albums, singles).
const PER_KIND: usize = 3;
const MAX_AGE_DAYS: i64 = 120;
/// Fewer known artists than this means the library is not read yet.
const MIN_ARTISTS: usize = 3;
const FRESH_FOR: Duration = Duration::from_secs(60 * 60);

struct Remembered {
    account: String,
    unheard: Vec<String>,
    at: Instant,
    known: Known,
}

#[derive(Clone)]
struct Known {
    found: Vec<Found>,
    library: Vec<String>,
    catalogs: HashMap<String, usize>,
}

static LAST: LazyLock<Mutex<Option<Remembered>>> = LazyLock::new(Mutex::default);
static FIRST_LOOKUP: Mutex<Option<(String, Instant)>> = Mutex::new(None);
const LIBRARY_WARMUP: Duration = Duration::from_secs(60);

/// The first home request often beats playlist hydration.
fn warming_up(session: &Session) -> bool {
    let Ok(mut first) = FIRST_LOOKUP.lock() else { return false };
    let account = session.username();
    if first.as_ref().is_none_or(|(previous, _)| previous != &account) {
        *first = Some((account, Instant::now()));
    }
    wait_for_library(metadata_batch::top_artists(MIN_ARTISTS).len(), first.as_ref().unwrap().1.elapsed())
}

fn wait_for_library(artists: usize, elapsed: Duration) -> bool {
    artists < MIN_ARTISTS && elapsed < LIBRARY_WARMUP
}

/// empty while the library is loading
pub(crate) async fn new_releases(session: &Session, taste: &ReleaseTaste, limit: usize) -> Vec<ArtistRelease> {
    if taste.artists.len() < MIN_ARTISTS && warming_up(session) {
        return Vec::new();
    }
    let account = session.username();
    let remembered = LAST.lock().ok().and_then(|last| {
        last.as_ref().filter(|last| last.account == account && last.unheard == taste.unheard && last.at.elapsed() < FRESH_FOR).map(|last| last.known.clone())
    });
    let known = match remembered {
        Some(known) => known,
        None => {
            let known = load(session, taste).await;
            if !known.found.is_empty()
                && let Ok(mut last) = LAST.lock()
            {
                *last = Some(Remembered { account, unheard: taste.unheard.clone(), at: Instant::now(), known: known.clone() });
            }
            known
        }
    };
    rank(&known.found, taste, &known.library, &known.catalogs, chrono::Utc::now().date_naive(), limit)
}

async fn load(session: &Session, taste: &ReleaseTaste) -> Known {
    let started = Instant::now();
    let library = metadata_batch::top_artists(LIBRARY_ARTISTS);
    let mut seen = HashSet::new();
    let artists: Vec<String> = taste.artists.iter().take(HEARD_ARTISTS).map(|artist| &artist.uri).chain(&library)
        .chain(taste.unheard.iter().take(UNHEARD_ARTISTS))
        .filter(|uri| seen.insert(uri.as_str()))
        .cloned()
        .collect();
    let mut catalogs = HashMap::new();
    let mut release_uris = Vec::new();
    let mut seen = HashSet::new();
    for (artist_uri, bytes) in metadata_batch::entities(session, ExtensionKind::ARTIST_V4, &artists).await {
        let Some(artist) = ArtistMessage::parse_from_bytes(&bytes).ok().and_then(|message| Artist::try_from(&message).ok()) else { continue };
        let albums: Vec<_> = artist.albums_current().collect();
        let singles: Vec<_> = artist.singles_current().collect();
        catalogs.insert(artist_uri, albums.len() + singles.len());
        for uri in newest(albums).chain(newest(singles)) {
            if let Ok(uri) = uri.to_uri()
                && seen.insert(uri.clone())
            {
                release_uris.push(uri);
            }
        }
    }
    let today = chrono::Utc::now().date_naive();
    let mut found: Vec<Found> = metadata_batch::entities(session, ExtensionKind::ALBUM_V4, &release_uris).await
        .into_iter()
        .filter_map(|(_, bytes)| {
            let album = Album::try_from(&AlbumMessage::parse_from_bytes(&bytes).ok()?).ok()?;
            let date = release_date(&album)?;
            let release = recent(date, today).then(|| release_from_album(album, ArtistReleaseType::Single)).flatten()?;
            Some(Found { release, date })
        })
        .collect();
    found.sort_by(|a, b| b.date.cmp(&a.date).then(a.release.name.cmp(&b.release.name)));
    // The same release under two ids (clean and explicit) shows once.
    let mut titles = HashSet::new();
    found.retain(|entry| titles.insert((entry.release.name.to_lowercase(), entry.release.artists.first().map(|artist| artist.uri.clone()))));
    info!(
        adapter = "librespot",
        phase = "new-releases",
        artists = artists.len(),
        heard = taste.artists.len().min(HEARD_ARTISTS),
        directions = ?taste.artists.iter().filter_map(|artist| artist.direction).max().map_or(0, |last| last + 1),
        releases = release_uris.len(),
        recent = found.len(),
        elapsed_ms = started.elapsed().as_millis(),
        "new releases loaded"
    );
    Known { found, library, catalogs }
}

/// Spotify lists an artist's releases newest first; the end is kept as well
/// in case an older answer comes the other way round.
fn newest<T>(all: Vec<T>) -> impl Iterator<Item = T> {
    let len = all.len();
    all.into_iter().enumerate().filter(move |(index, _)| *index < PER_KIND || *index + 1 >= len.max(1)).map(|(_, item)| item)
}

fn release_date(album: &Album) -> Option<chrono::NaiveDate> {
    let year = album.date.year();
    chrono::NaiveDate::from_ymd_opt(year, u32::from(u8::from(album.date.month())), u32::from(album.date.day()))
}

fn recent(date: chrono::NaiveDate, today: chrono::NaiveDate) -> bool {
    let age = today.signed_duration_since(date).num_days();
    (-1..=MAX_AGE_DAYS).contains(&age)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn library_warmup_ends_when_ready_or_after_a_bounded_wait() {
        assert!(wait_for_library(0, Duration::ZERO));
        assert!(wait_for_library(2, Duration::from_secs(59)));
        assert!(!wait_for_library(3, Duration::ZERO));
        assert!(!wait_for_library(0, Duration::from_secs(60)));
    }

    #[test]
    fn keeps_the_newest_few_and_the_last_one() {
        assert_eq!(newest((0..10).collect()).collect::<Vec<_>>(), vec![0, 1, 2, 9]);
        assert_eq!(newest(vec![7]).collect::<Vec<_>>(), vec![7]);
    }

    #[test]
    fn only_recent_releases_count() {
        let today = chrono::NaiveDate::from_ymd_opt(2026, 10, 6).unwrap();
        assert!(recent(today, today));
        assert!(recent(today - chrono::Duration::days(MAX_AGE_DAYS), today));
        assert!(!recent(today - chrono::Duration::days(MAX_AGE_DAYS + 1), today));
        assert!(!recent(today + chrono::Duration::days(5), today));
    }
}
