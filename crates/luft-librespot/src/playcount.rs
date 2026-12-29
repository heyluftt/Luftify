use std::collections::HashMap;

use serde_json::Value;

use crate::queue::canonicalize_item_uri;

pub(crate) fn apply_counts(tracks: &mut [luft_core::MediaItem], counts: &HashMap<String, u64>) {
    if counts.is_empty() {
        return;
    }
    for track in tracks {
        if track.play_count.is_some() {
            continue;
        }
        if let Some(count) = lookup_count(counts, &track.uri) {
            track.play_count = Some(count);
        }
    }
}

fn lookup_count(counts: &HashMap<String, u64>, uri: &str) -> Option<u64> {
    if let Some(count) = counts.get(uri) {
        return Some(*count);
    }
    let canonical = canonicalize_track_uri(uri)?;
    counts.get(&canonical).copied().or_else(|| {
        counts.iter().find_map(|(key, count)| {
            canonicalize_track_uri(key)
                .filter(|item| item == &canonical)
                .map(|_| *count)
        })
    })
}

pub(crate) fn collect(value: &Value) -> HashMap<String, u64> {
    let mut counts = HashMap::new();
    collect_play_counts(value, &mut counts);
    counts
}

fn collect_play_counts(value: &Value, counts: &mut HashMap<String, u64>) {
    match value {
        Value::Array(items) => {
            for item in items {
                collect_play_counts(item, counts);
            }
        }
        Value::Object(object) => {
            let uri = object
                .get("uri")
                .and_then(Value::as_str)
                .or_else(|| object.get("gid").and_then(Value::as_str));
            if let (Some(uri), Some(count)) = (uri, play_count_value(object))
                && let Some(uri) = canonicalize_track_uri(uri)
            {
                counts.insert(uri, count);
            }
            for nested in object.values() {
                collect_play_counts(nested, counts);
            }
        }
        _ => {}
    }
}

fn play_count_value(object: &serde_json::Map<String, Value>) -> Option<u64> {
    for key in ["count", "playcount", "playCount", "play_count"] {
        if let Some(count) = object.get(key).and_then(as_count) {
            return Some(count);
        }
    }
    None
}

fn as_count(value: &Value) -> Option<u64> {
    match value {
        Value::Number(number) => number
            .as_u64()
            .or_else(|| number.as_i64().and_then(|value| u64::try_from(value).ok()))
            .or_else(|| number.to_string().trim().parse().ok()),
        Value::String(text) => text.trim().parse().ok(),
        Value::Object(object) => object.get("value").and_then(as_count),
        _ => None,
    }
}

fn canonicalize_track_uri(uri: &str) -> Option<String> {
    canonicalize_item_uri(uri).or_else(|| {
        let trimmed = uri.trim();
        trimmed
            .starts_with("spotify:track:")
            .then(|| trimmed.to_string())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_nested_album_playcount_payloads() {
        let counts = collect(
            &serde_json::from_str(r#"{
              "data": {
                "artistUnion": {
                  "discography": {
                    "topTracks": {
                      "items": [
                        { "track": { "uri": "spotify:track:nightcall", "playcount": "222793148" } },
                        { "track": { "uri": "spotify:track:oddlook", "playcount": { "value": 1234 } } }
                      ]
                    }
                  }
                }
              }
            }"#).unwrap(),
        );
        assert_eq!(
            counts.get("spotify:track:nightcall"),
            Some(&222_793_148),
            "{counts:?}"
        );
        assert_eq!(
            counts.get("spotify:track:oddlook"),
            Some(&1_234),
            "{counts:?}"
        );
    }

    #[test]
    fn attaches_counts_by_canonical_track_uri() {
        let mut tracks = vec![luft_core::MediaItem {
            uri: "spotify:track:3n3Ppam7vgaVa1iaRUc9Lp?context=artist".to_string(),
            source: luft_core::MediaSource::Spotify,
            item_type: luft_core::MediaItemType::Track,
            title: "Nightcall".to_string(),
            creators: Vec::new(),
            album_name: None,
            album_uri: None,
            duration_ms: None,
            play_count: None,
            cover_uri: None,
            canvas_url: None,
            added_at: None,
            playlist_entry_id: None,
            added_by: None,
            explicit: false,
            playable: true,
        }];
        let mut counts = HashMap::new();
        counts.insert("spotify:track:3n3Ppam7vgaVa1iaRUc9Lp".to_string(), 42);
        apply_counts(&mut tracks, &counts);
        assert_eq!(tracks[0].play_count, Some(42));
    }
}
