use std::borrow::Cow;

use librespot::core::SpotifyUri;

const ID_LEN: usize = 22;

pub(crate) fn same_item_uri(left: &str, right: &str) -> bool {
    if left == right {
        return true;
    }
    let (left_key, right_key) = (item_uri_key(left), item_uri_key(right));
    if left_key.len() == ID_LEN && right_key.len() == ID_LEN {
        return left_key == right_key;
    }
    matches!((canonicalize_item_uri(left), canonicalize_item_uri(right)), (Some(left), Some(right)) if left == right)
}

/// same_item_uri for sets
pub(crate) fn item_identity(uri: &str) -> Cow<'_, str> {
    let key = item_uri_key(uri);
    if key.len() == ID_LEN {
        return Cow::Borrowed(key);
    }
    canonicalize_item_uri(uri).map_or(Cow::Borrowed(uri), Cow::Owned)
}

#[must_use]
pub(crate) fn canonicalize_item_uri(uri: &str) -> Option<String> {
    let base = uri.split(['?', '#']).next().unwrap_or(uri).trim();
    match SpotifyUri::from_uri(base).ok()? {
        parsed @ (SpotifyUri::Track { .. }
        | SpotifyUri::Episode { .. }
        | SpotifyUri::Local { .. }) => parsed.to_uri().ok(),
        SpotifyUri::Unknown { .. } => {
            let id = base.strip_prefix("spotify:unknown:")?;
            let track_uri = format!("spotify:track:{id}");
            matches!(
                SpotifyUri::from_uri(&track_uri),
                Ok(SpotifyUri::Track { .. })
            )
            .then_some(track_uri)
        }
        _ => None,
    }
}

fn item_uri_key(uri: &str) -> &str {
    let base = uri.split(['?', '#']).next().unwrap_or(uri).trim();
    base.rsplit(':').next().unwrap_or(base)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn identity_agrees_with_same_item_uri() {
        let uris = [
            "spotify:track:3n3Ppam7vgaVa1iaRUc9Lp",
            "spotify:track:3n3Ppam7vgaVa1iaRUc9Lp?context=1",
            "spotify:unknown:3n3Ppam7vgaVa1iaRUc9Lp",
            "spotify:track:4cOdK2wGLETKBW3PvgPWqT",
            "spotify:local:Artist:Album:Track:180",
            "spotify:local:Artist:Album:Other:180",
            "spotify:track:123",
            "",
        ];
        for left in uris {
            for right in uris {
                assert_eq!(same_item_uri(left, right), item_identity(left) == item_identity(right), "{left} {right}");
            }
        }
        assert!(same_item_uri(uris[0], uris[2]));
        assert!(!same_item_uri(uris[4], uris[5]));
    }

    #[test]
    fn canonicalize_turns_unknown_and_query_uris_into_tracks() {
        assert_eq!(
            canonicalize_item_uri("spotify:track:3n3Ppam7vgaVa1iaRUc9Lp?context=1").as_deref(),
            Some("spotify:track:3n3Ppam7vgaVa1iaRUc9Lp")
        );
        assert_eq!(
            canonicalize_item_uri("spotify:unknown:3n3Ppam7vgaVa1iaRUc9Lp").as_deref(),
            Some("spotify:track:3n3Ppam7vgaVa1iaRUc9Lp")
        );
        assert_eq!(canonicalize_item_uri("spotify:playlist:abc"), None);
    }

    #[test]
    fn canonicalize_rejects_malformed_playable_uris() {
        assert_eq!(canonicalize_item_uri("spotify:track:123"), None);
        assert_eq!(canonicalize_item_uri("spotify:episode:123"), None);
        assert_eq!(
            canonicalize_item_uri("spotify:track:3n3Ppam7vgaVa1iaRUc9L!"),
            None
        );
        assert_eq!(canonicalize_item_uri("spotify:unknown:123"), None);
        assert_eq!(
            canonicalize_item_uri("spotify:local:Artist:Album:Track:not-a-duration"),
            None
        );
    }

    #[test]
    fn canonicalize_keeps_valid_episode_and_local_uris() {
        assert_eq!(
            canonicalize_item_uri("spotify:episode:3n3Ppam7vgaVa1iaRUc9Lp#fragment").as_deref(),
            Some("spotify:episode:3n3Ppam7vgaVa1iaRUc9Lp")
        );
        assert_eq!(
            canonicalize_item_uri("spotify:local:Artist:Album:Track:127").as_deref(),
            Some("spotify:local:Artist:Album:Track:127")
        );
    }
}
