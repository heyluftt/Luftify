use librespot::{
    core::{Session, SpotifyUri},
    metadata::{Album, Artist, Metadata, album::AlbumType},
};
use luft_core::{
    ArtistDetails, ArtistDiscographyCategoryStatus, ArtistDiscographyStatus, ArtistRelease,
    ArtistReleaseType, EntitySummary, ProviderError,
};
use std::{collections::HashMap, time::{Duration, Instant}};

use tracing::info;

use crate::metadata::cover_from_images;

const POPULAR_TRACK_LIMIT: usize = 10;
const ARTIST_TIMEOUT: Duration = Duration::from_secs(10);
const ARTIST_RETRY_PAUSE: Duration = Duration::from_millis(400);

pub(crate) async fn load_artist_details(
    session: &Session,
    uri: &str,
) -> Result<ArtistDetails, ProviderError> {
    let parsed = SpotifyUri::from_uri(uri).map_err(|error| {
        ProviderError::InvalidRequest(format!("Ungültige Künstler-URI: {error}"))
    })?;
    let started = Instant::now();
    let artist = match fetch_artist(session, &parsed).await {
        Ok(artist) => artist,
        Err(_) => {
            tokio::time::sleep(ARTIST_RETRY_PAUSE).await;
            fetch_artist(session, &parsed).await?
        }
    };
    let profile_ms = started.elapsed().as_millis();
    let artist_uri = artist.id.to_uri().unwrap_or_else(|_| uri.to_string());
    let image_uri =
        cover_from_images(&artist.portrait_group).or_else(|| cover_from_images(&artist.portraits));
    let popular_uris = popular_track_uris(&artist, &session.country());
    let groups = [
        (uris(artist.albums_current()), ArtistReleaseType::Album),
        (uris(artist.singles_current()), ArtistReleaseType::Single),
        (uris(artist.compilations_current()), ArtistReleaseType::Compilation),
    ];
    let (popular_tracks, [albums, singles, compilations]) = tokio::join!(
        crate::metadata_batch::tracks_in_order(session, &popular_uris),
        load_releases(session, &groups),
    );
    info!(
        adapter = "librespot",
        phase = "artist-profile",
        tracks = popular_tracks.len(),
        albums = albums.0.len(),
        singles = singles.0.len(),
        compilations = compilations.0.len(),
        asked = groups.iter().map(|(uris, _)| uris.len()).sum::<usize>(),
        profile_ms,
        elapsed_ms = started.elapsed().as_millis(),
        "artist profile loaded"
    );

    Ok(ArtistDetails {
        uri: artist_uri,
        name: artist.name,
        image_uri,
        popular_tracks,
        discography_status: Some(ArtistDiscographyStatus {
            albums: albums.1,
            singles: singles.1,
            compilations: compilations.1,
        }),
        albums: albums.0,
        singles: singles.0,
        compilations: compilations.0,
    })
}

async fn fetch_artist(session: &Session, uri: &SpotifyUri) -> Result<Artist, ProviderError> {
    tokio::time::timeout(ARTIST_TIMEOUT, Artist::get(session, uri))
        .await
        .map_err(|_| ProviderError::Timeout)?
        .map_err(|error| ProviderError::Internal(format!("Künstlerprofil konnte nicht geladen werden: {error}")))
}

fn uris<'a>(releases: impl Iterator<Item = &'a SpotifyUri>) -> Vec<String> {
    releases.filter_map(|uri| uri.to_uri().ok()).collect()
}

/// Name and picture of several artists in one batch, e.g. for the top artists
/// in the listening analysis; artists without an answer are left out.
pub(crate) async fn load_artist_portraits(session: &Session, uris: &[String]) -> Vec<EntitySummary> {
    use librespot::protocol::{extension_kind::ExtensionKind, metadata::Artist as ArtistMessage};
    use protobuf::Message;
    crate::metadata_batch::entities(session, ExtensionKind::ARTIST_V4, uris).await
        .into_iter()
        .filter_map(|(uri, bytes)| {
            let artist = Artist::try_from(&ArtistMessage::parse_from_bytes(&bytes).ok()?).ok()?;
            Some(EntitySummary {
                uri,
                name: artist.name,
                subtitle: None,
                cover_uri: cover_from_images(&artist.portrait_group).or_else(|| cover_from_images(&artist.portraits)),
                can_modify: None,
                library: None,
            })
        })
        .collect()
}

fn popular_track_uris(artist: &Artist, country: &str) -> Vec<String> {
    artist
        .top_tracks
        .for_country(country)
        .iter()
        .filter_map(|uri| uri.to_uri().ok())
        .take(POPULAR_TRACK_LIMIT)
        .collect()
}

type Releases = (Vec<ArtistRelease>, ArtistDiscographyCategoryStatus);

async fn load_releases(session: &Session, groups: &[(Vec<String>, ArtistReleaseType); 3]) -> [Releases; 3] {
    use librespot::protocol::extension_kind::ExtensionKind;
    let mut asked: Vec<String> = Vec::new();
    for uri in groups.iter().flat_map(|(uris, _)| uris) {
        if !asked.contains(uri) {
            asked.push(uri.clone());
        }
    }
    let mut found: HashMap<String, Vec<u8>> = crate::metadata_batch::entities(session, ExtensionKind::ALBUM_V4, &asked).await.into_iter().collect();
    asked.retain(|uri| !found.contains_key(uri));
    if !asked.is_empty() {
        found.extend(crate::metadata_batch::entities(session, ExtensionKind::ALBUM_V4, &asked).await);
    }
    groups.each_ref().map(|(uris, kind)| {
        let mut releases: Vec<(usize, ArtistRelease)> = uris
            .iter()
            .enumerate()
            .filter_map(|(index, uri)| Some((index, parse_release(found.get(uri)?, *kind)?)))
            .collect();
        let status = release_status(uris.len(), releases.len());
        sort_releases_newest_first(&mut releases);
        (releases.into_iter().map(|(_, release)| release).collect(), status)
    })
}

// single gaps are normal (withdrawn or region locked)
fn release_status(asked: usize, found: usize) -> ArtistDiscographyCategoryStatus {
    if asked.saturating_sub(found) * 4 > asked {
        ArtistDiscographyCategoryStatus::Failed
    } else {
        ArtistDiscographyCategoryStatus::Loaded
    }
}

fn parse_release(bytes: &[u8], fallback_type: ArtistReleaseType) -> Option<ArtistRelease> {
    use librespot::protocol::metadata::Album as AlbumMessage;
    use protobuf::Message;
    release_from_album(Album::try_from(&AlbumMessage::parse_from_bytes(bytes).ok()?).ok()?, fallback_type)
}

pub(crate) fn release_from_album(album: Album, fallback_type: ArtistReleaseType) -> Option<ArtistRelease> {
    let album_uri = album.id.to_uri().ok()?;
    let (release_date, year) = album_release_fields(&album.date);
    Some(ArtistRelease {
        uri: album_uri,
        name: album.name,
        subtitle: None,
        cover_uri: cover_from_images(&album.cover_group)
            .or_else(|| cover_from_images(&album.covers)),
        release_date,
        year,
        release_type: release_type_from_album(album.album_type, fallback_type),
        artists: album
            .artists
            .iter()
            .filter_map(|artist| {
                let name = artist.name.trim();
                if name.is_empty() {
                    return None;
                }
                Some(EntitySummary {
                    uri: artist.id.to_uri().unwrap_or_default(),
                    name: name.to_string(),
                    subtitle: None,
                    cover_uri: None,
                    can_modify: None,
                    library: None,
                })
            })
            .collect(),
    })
}

pub(crate) fn album_release_fields(date: &librespot::core::date::Date) -> (Option<String>, Option<u32>) {
    let year = u32::try_from(date.year()).ok().filter(|year| *year >= 1000);
    let Some(year) = year else {
        return (None, None);
    };
    let month = u8::from(date.month());
    let day = date.day();
    (Some(format!("{year:04}-{month:02}-{day:02}")), Some(year))
}

fn sort_releases_newest_first(releases: &mut [(usize, ArtistRelease)]) {
    releases.sort_by(|(left_index, left), (right_index, right)| {
        release_recency_key(right)
            .cmp(&release_recency_key(left))
            .then(left_index.cmp(right_index))
    });
}

fn release_recency_key(release: &ArtistRelease) -> (u32, u32, u32) {
    if let Some(date) = release.release_date.as_deref() {
        let mut parts = date.split('-');
        let year = parts.next().and_then(|part| part.parse().ok()).unwrap_or(0);
        let month = parts.next().and_then(|part| part.parse().ok()).unwrap_or(0);
        let day = parts.next().and_then(|part| part.parse().ok()).unwrap_or(0);
        return (year, month, day);
    }
    (release.year.unwrap_or(0), 0, 0)
}

pub(crate) fn release_type_from_album(
    album_type: AlbumType,
    fallback: ArtistReleaseType,
) -> ArtistReleaseType {
    match album_type {
        AlbumType::ALBUM => ArtistReleaseType::Album,
        AlbumType::SINGLE => ArtistReleaseType::Single,
        AlbumType::COMPILATION => ArtistReleaseType::Compilation,
        AlbumType::EP => ArtistReleaseType::Ep,
        _ => fallback,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_lost_batch_counts_as_failed_but_single_gaps_do_not() {
        assert_eq!(release_status(0, 0), ArtistDiscographyCategoryStatus::Loaded);
        assert_eq!(release_status(40, 38), ArtistDiscographyCategoryStatus::Loaded);
        assert_eq!(release_status(150, 50), ArtistDiscographyCategoryStatus::Failed);
        assert_eq!(release_status(3, 0), ArtistDiscographyCategoryStatus::Failed);
    }

    #[test]
    fn album_types_map_to_artist_releases() {
        assert_eq!(
            release_type_from_album(AlbumType::SINGLE, ArtistReleaseType::Album),
            ArtistReleaseType::Single
        );
        assert_eq!(
            release_type_from_album(AlbumType::EP, ArtistReleaseType::Single),
            ArtistReleaseType::Ep
        );
    }

    #[test]
    fn singles_are_ordered_newest_first() {
        let dinner = ArtistRelease {
            uri: "spotify:album:dinner".into(),
            name: "dinner party fun".into(),
            subtitle: None,
            cover_uri: None,
            release_date: Some("2026-06-20".into()),
            year: Some(2026),
            release_type: ArtistReleaseType::Single,
            artists: Vec::new(),
        };
        let pier = ArtistRelease {
            uri: "spotify:album:pier".into(),
            name: "santa monica pier pressure".into(),
            subtitle: None,
            cover_uri: None,
            release_date: Some("2026-08-14".into()),
            year: Some(2026),
            release_type: ArtistReleaseType::Single,
            artists: Vec::new(),
        };
        let mut releases = vec![(0, dinner), (1, pier.clone())];
        sort_releases_newest_first(&mut releases);
        assert_eq!(releases[0].1.name, "santa monica pier pressure");
        assert_eq!(releases[1].1.name, "dinner party fun");
    }
}
