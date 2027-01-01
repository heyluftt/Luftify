use luft_core::{MediaCreator, MediaItem, MediaItemType};

use crate::metadata::is_placeholder_title;

const LOCAL: &str = "spotify:local:";

/// `spotify:local:artist:album:title:seconds`
pub(crate) fn fill_from_address(item: &mut MediaItem) {
    let Some(rest) = item.uri.strip_prefix(LOCAL) else { return };
    let mut parts = rest.split(':').map(decode);
    let (Some(artist), Some(album), Some(title), seconds) = (parts.next(), parts.next(), parts.next(), parts.next()) else {
        item.playable = false;
        return;
    };
    item.item_type = MediaItemType::LocalTrack;
    item.playable = false;
    if !title.is_empty() {
        item.title = title;
    }
    if !artist.is_empty() {
        item.creators = vec![MediaCreator { name: artist, uri: None }];
    }
    item.album_name = Some(album).filter(|album| !album.is_empty());
    item.duration_ms = seconds.and_then(|seconds| seconds.parse::<u64>().ok()).filter(|seconds| *seconds > 0).map(|seconds| seconds * 1_000);
}

// old copies still say "loading"
pub fn complete_local_items(items: &mut [MediaItem]) {
    for item in items {
        if item.playable || is_placeholder_title(&item.title, &item.uri) {
            fill_from_address(item);
        }
    }
}

fn decode(part: &str) -> String {
    let bytes = part.as_bytes();
    let mut plain = Vec::with_capacity(bytes.len());
    let mut at = 0;
    while at < bytes.len() {
        let escaped = (bytes[at] == b'%')
            .then(|| bytes.get(at + 1..at + 3))
            .flatten()
            .and_then(|hex| std::str::from_utf8(hex).ok())
            .and_then(|hex| u8::from_str_radix(hex, 16).ok());
        match escaped {
            Some(byte) => {
                plain.push(byte);
                at += 3;
            }
            None => {
                plain.push(if bytes[at] == b'+' { b' ' } else { bytes[at] });
                at += 1;
            }
        }
    }
    String::from_utf8_lossy(&plain).trim().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::metadata::loading_item;

    #[test]
    fn the_address_names_the_song() {
        let item = loading_item("spotify:local:Biteki+%E3%81%B3::sewerperson+-+how+long%3F:79");
        assert_eq!(item.title, "sewerperson - how long?");
        assert_eq!(item.creators[0].name, "Biteki び");
        assert_eq!(item.album_name, None);
        assert_eq!(item.duration_ms, Some(79_000));
        assert!(!item.playable);

        let bare = loading_item("spotify:local:::100%+wahr:0");
        assert_eq!(bare.title, "100% wahr");
        assert!(bare.creators.is_empty() && bare.duration_ms.is_none());
    }

    #[test]
    fn stored_placeholders_are_filled_and_keep_their_entry() {
        let mut stored = [loading_item("spotify:track:3q3FAdTIqTixiMyM4O0pKv"), loading_item("spotify:local:A:B:C:60")];
        stored[1].title = crate::metadata::LOADING_TITLE.into();
        stored[1].playable = true;
        stored[1].playlist_entry_id = Some("e1".into());
        complete_local_items(&mut stored);
        assert!(stored[0].playable);
        assert_eq!(stored[1].title, "C");
        assert_eq!(stored[1].album_name.as_deref(), Some("B"));
        assert_eq!(stored[1].playlist_entry_id.as_deref(), Some("e1"));
        assert!(!stored[1].playable);
    }
}
