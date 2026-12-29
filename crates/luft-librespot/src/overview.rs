//! extras for artist and album pages, nothing waits for them
use librespot::core::Session;
use luft_core::{AlbumExtras, ArtistOverview, ArtistRelease, ArtistReleaseType, EntitySummary, ProviderError};
use serde_json::{Value, json};
use tracing::info;

use crate::{
    catalog::{entity_from_value, items},
    metadata::normalize_cover_url,
    pathfinder, playcount,
};

const ALBUM_TRACKS: u32 = 300;
const BIOGRAPHY_MAX: usize = 4_000;

pub(crate) async fn artist(session: &Session, uri: &str) -> Result<ArtistOverview, ProviderError> {
    let started = std::time::Instant::now();
    let variables = json!({ "uri": uri, "locale": "", "includePrerelease": false });
    let data = pathfinder::query(session, &pathfinder::ARTIST_OVERVIEW, variables).await.ok_or(ProviderError::Timeout)?;
    let artist = data.get("artistUnion").filter(|artist| artist.get("profile").is_some()).ok_or(ProviderError::Timeout)?;
    let mut overview = overview_from_value(artist);
    let uris = top_track_uris(artist);
    overview.popular_tracks = crate::metadata_batch::tracks_in_order(session, &uris).await;
    playcount::apply_counts(&mut overview.popular_tracks, &playcount::collect(artist));
    info!(
        adapter = "librespot",
        phase = "artist-overview",
        tracks = overview.popular_tracks.len(),
        related = overview.related_artists.len(),
        elapsed_ms = started.elapsed().as_millis(),
        "artist overview loaded"
    );
    Ok(overview)
}

pub(crate) async fn album(session: &Session, uri: &str) -> Result<AlbumExtras, ProviderError> {
    let variables = json!({ "uri": uri, "locale": "", "offset": 0, "limit": ALBUM_TRACKS });
    let data = pathfinder::query(session, &pathfinder::ALBUM, variables).await.ok_or(ProviderError::Timeout)?;
    let album = data.get("albumUnion").filter(|album| album.get("tracksV2").is_some()).ok_or(ProviderError::Timeout)?;
    Ok(extras_from_value(album, uri))
}

fn overview_from_value(artist: &Value) -> ArtistOverview {
    let number = |path: &str| artist.pointer(path).and_then(Value::as_u64).filter(|number| *number > 0);
    let mut playlists: Vec<EntitySummary> = Vec::new();
    for path in ["/profile/playlistsV2", "/relatedContent/featuringV2"] {
        for playlist in entities(artist.pointer(path)) {
            if !playlists.iter().any(|known| known.uri == playlist.uri) {
                playlists.push(playlist);
            }
        }
    }
    ArtistOverview {
        monthly_listeners: number("/stats/monthlyListeners"),
        followers: number("/stats/followers"),
        world_rank: number("/stats/worldRank").and_then(|rank| u32::try_from(rank).ok()),
        verified: artist.pointer("/onPlatformReputationTrait/verification/isVerified").and_then(Value::as_bool).unwrap_or(false),
        header_uri: widest_image(artist.pointer("/headerImage/data/sources")),
        biography: artist.pointer("/profile/biography/text").and_then(Value::as_str).and_then(plain_text),
        popular_tracks: Vec::new(),
        popular_releases: list(artist.pointer("/discography/popularReleasesAlbums"))
            .iter()
            .filter_map(|release| release.get("uri")?.as_str().map(str::to_owned))
            .collect(),
        related_artists: entities(artist.pointer("/relatedContent/relatedArtists")),
        appears_on: list(artist.pointer("/relatedContent/appearsOn"))
            .iter()
            .filter_map(|group| list(group.get("releases")).into_iter().next().and_then(release))
            .collect(),
        playlists,
    }
}

fn extras_from_value(album: &Value, uri: &str) -> AlbumExtras {
    let mut more_releases: Vec<ArtistRelease> = Vec::new();
    for artist in list(album.get("moreAlbumsByArtist")) {
        for found in list(artist.pointer("/discography/popularReleasesAlbums")).into_iter().filter_map(release) {
            if found.uri != uri && !more_releases.iter().any(|known| known.uri == found.uri) {
                more_releases.push(found);
            }
        }
    }
    AlbumExtras { play_counts: album.get("tracksV2").map(playcount::collect).unwrap_or_default(), more_releases }
}

fn top_track_uris(artist: &Value) -> Vec<String> {
    list(artist.pointer("/discography/topTracks"))
        .iter()
        .filter_map(|item| item.pointer("/track/uri")?.as_str().map(str::to_owned))
        .collect()
}

fn list(value: Option<&Value>) -> Vec<&Value> {
    value.map(items).unwrap_or_default()
}

fn entities(value: Option<&Value>) -> Vec<EntitySummary> {
    list(value).into_iter().filter_map(entity_from_value).collect()
}

fn release(value: &Value) -> Option<ArtistRelease> {
    let entry = entity_from_value(value).filter(|entry| entry.uri.contains(":album:"))?;
    let part = |name: &str| value.pointer(&format!("/date/{name}")).and_then(Value::as_u64);
    let year = part("year").and_then(|year| u32::try_from(year).ok());
    let release_date = match (year, part("month"), part("day")) {
        (Some(year), Some(month), Some(day)) => Some(format!("{year:04}-{month:02}-{day:02}")),
        _ => None,
    };
    let artists = list(value.get("artists"))
        .into_iter()
        .filter_map(|artist| Some(EntitySummary {
            uri: artist.get("uri")?.as_str()?.to_owned(),
            name: artist.pointer("/profile/name")?.as_str()?.to_owned(),
            subtitle: None,
            cover_uri: None,
            can_modify: None,
            library: None,
        }))
        .collect();
    Some(ArtistRelease {
        uri: entry.uri,
        name: entry.name,
        subtitle: None,
        cover_uri: entry.cover_uri,
        release_date,
        year,
        release_type: match value.get("type").and_then(Value::as_str) {
            Some("ALBUM") => ArtistReleaseType::Album,
            Some("SINGLE") => ArtistReleaseType::Single,
            Some("EP") => ArtistReleaseType::Ep,
            Some("COMPILATION") => ArtistReleaseType::Compilation,
            _ => ArtistReleaseType::Unknown,
        },
        artists,
    })
}

fn widest_image(sources: Option<&Value>) -> Option<String> {
    let width = |source: &Value| source.get("maxWidth").or_else(|| source.get("width")).and_then(Value::as_u64).unwrap_or(0);
    let url = sources?.as_array()?.iter().max_by_key(|source| width(source))?.get("url")?.as_str()?;
    normalize_cover_url(url)
}

// comes as html
fn plain_text(html: &str) -> Option<String> {
    let mut text = String::with_capacity(html.len());
    let mut rest = html;
    while let Some(start) = rest.find('<') {
        text.push_str(&rest[..start]);
        let Some(end) = rest[start..].find('>') else {
            rest = "";
            break;
        };
        let tag = &rest[start + 1..start + end];
        if tag.starts_with("br") || tag.starts_with("/p") {
            text.push('\n');
        }
        rest = &rest[start + end + 1..];
    }
    text.push_str(rest);
    for (entity, plain) in [("&#34;", "\""), ("&quot;", "\""), ("&#39;", "'"), ("&#x27;", "'"), ("&apos;", "'"), ("&#x2F;", "/"), ("&nbsp;", " "), ("&lt;", "<"), ("&gt;", ">"), ("&amp;", "&")] {
        text = text.replace(entity, plain);
    }
    let text = text.trim();
    (!text.is_empty()).then(|| text.chars().take(BIOGRAPHY_MAX).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_artist_page_answer() {
        let artist = json!({
            "stats": { "monthlyListeners": 122_246_472_u64, "followers": 92_491_173_u64, "worldRank": 0 },
            "onPlatformReputationTrait": { "verification": { "isVerified": true } },
            "headerImage": { "data": { "sources": [
                { "maxWidth": 1494, "url": "https://image-cdn-ak.spotifycdn.com/image/small" },
                { "maxWidth": 1920, "url": "https://i2o.scdn.co/image/large" }
            ] } },
            "profile": {
                "name": "Example",
                "biography": { "text": "Works with <a href=\"spotify:artist:1\">Someone</a> &amp; others." },
                "playlistsV2": { "items": [{ "data": { "__typename": "Playlist", "name": "Set", "uri": "spotify:playlist:a", "ownerV2": { "data": { "name": "Example" } } } }] }
            },
            "discography": {
                "topTracks": { "items": [{ "track": { "uri": "spotify:track:7so0lgd0zP2Sbgs2d7a1SZ", "playcount": "4248958075" } }] },
                "popularReleasesAlbums": { "items": [{ "uri": "spotify:album:x" }] }
            },
            "relatedContent": {
                "relatedArtists": { "items": [{ "uri": "spotify:artist:r", "profile": { "name": "Related" }, "visuals": { "avatarImage": { "sources": [{ "url": "https://i.scdn.co/image/r" }] } } }] },
                "appearsOn": { "items": [{ "releases": { "items": [{ "uri": "spotify:album:o", "name": "Other", "type": "ALBUM", "date": { "year": 2026 }, "artists": { "items": [{ "uri": "spotify:artist:k", "profile": { "name": "Kay" } }] } }] } }] },
                "featuringV2": { "items": [{ "data": { "__typename": "GenericError" } }, { "data": { "__typename": "Playlist", "name": "Set", "uri": "spotify:playlist:a" } }] }
            }
        });
        let overview = overview_from_value(&artist);
        assert_eq!((overview.monthly_listeners, overview.world_rank, overview.verified), (Some(122_246_472), None, true));
        assert_eq!(overview.header_uri.as_deref(), Some("https://i2o.scdn.co/image/large"));
        assert_eq!(overview.biography.as_deref(), Some("Works with Someone & others."));
        assert_eq!(overview.related_artists[0].cover_uri.as_deref(), Some("https://i.scdn.co/image/r"));
        assert_eq!((overview.appears_on[0].name.as_str(), overview.appears_on[0].artists[0].name.as_str()), ("Other", "Kay"));
        assert_eq!(overview.playlists.len(), 1);
        assert_eq!(top_track_uris(&artist), ["spotify:track:7so0lgd0zP2Sbgs2d7a1SZ"]);
        assert_eq!(playcount::collect(&artist).get("spotify:track:7so0lgd0zP2Sbgs2d7a1SZ"), Some(&4_248_958_075));
    }

    #[test]
    fn leaves_the_open_album_out_of_the_others() {
        let album = json!({
            "tracksV2": { "items": [{ "track": { "uri": "spotify:track:6b8Be6ljOzmkOmFslEb23P", "playcount": "12" } }] },
            "moreAlbumsByArtist": { "items": [{ "discography": { "popularReleasesAlbums": { "items": [
                { "uri": "spotify:album:open", "name": "Open", "type": "ALBUM" },
                { "uri": "spotify:album:next", "name": "Next", "type": "SINGLE", "date": { "year": 2026, "month": 2, "day": 27 } }
            ] } } }] }
        });
        let extras = extras_from_value(&album, "spotify:album:open");
        assert_eq!(extras.play_counts.len(), 1);
        assert_eq!(extras.more_releases.len(), 1);
        assert_eq!(extras.more_releases[0].release_date.as_deref(), Some("2026-02-27"));
        assert_eq!(extras.more_releases[0].release_type, ArtistReleaseType::Single);
    }
}
