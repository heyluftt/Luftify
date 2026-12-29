use super::*;
use serde_json::Value;

const PROFILE_TIMEOUT: Duration = Duration::from_secs(4);

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpotifyProfile {
    pub display_name: Option<String>,
    pub image_url: Option<String>,
}

impl LibrespotService {
    pub async fn spotify_profile(&self) -> SpotifyProfile {
        let Ok(session) = self.session_clone().await else {
            return SpotifyProfile::default();
        };
        let username = session.username();
        let Some(path) = path_segment(&username) else {
            return SpotifyProfile::default();
        };
        let answer = tokio::time::timeout(
            PROFILE_TIMEOUT,
            session.spclient().get_user_profile(&path, None, None),
        )
        .await;
        match answer {
            Ok(Ok(body)) => serde_json::from_slice(&body)
                .map(|value| parse(&value, &username))
                .unwrap_or_default(),
            _ => {
                info!(adapter = "librespot", "spotify profile not available");
                SpotifyProfile::default()
            }
        }
    }
}

fn path_segment(username: &str) -> Option<String> {
    let mut url = reqwest::Url::parse("http://localhost/").ok()?;
    url.path_segments_mut().ok()?.push(username);
    Some(url.path().trim_matches('/').to_owned()).filter(|segment| !segment.is_empty())
}

fn parse(value: &Value, username: &str) -> SpotifyProfile {
    SpotifyProfile {
        display_name: ["display_name", "displayName", "name"]
            .iter()
            .filter_map(|key| value.get(key)?.as_str())
            .map(str::trim)
            // without a name spotify repeats the id
            .find(|name| !name.is_empty() && !name.eq_ignore_ascii_case(username))
            .map(|name| name.chars().take(100).collect()),
        image_url: ["image_url", "imageUrl"]
            .iter()
            .filter_map(|key| value.get(key)?.as_str())
            .chain(
                value
                    .get("images")
                    .and_then(Value::as_array)
                    .into_iter()
                    .flatten()
                    .filter_map(|image| image.as_str().or_else(|| image.get("url")?.as_str())),
            )
            .find_map(image_link),
    }
}

fn image_link(raw: &str) -> Option<String> {
    let link = match raw.trim().strip_prefix("spotify:image:") {
        Some(id) => format!("https://i.scdn.co/image/{id}"),
        None => raw.trim().to_owned(),
    };
    (link.starts_with("https://") && link.len() <= 2048).then_some(link)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn both_known_shapes_are_read() {
        let internal = json!({ "name": "Alice", "image_url": "https://i.scdn.co/image/a" });
        let web = json!({ "display_name": "Alice", "images": [{ "url": "spotify:image:a" }] });
        assert_eq!(parse(&internal, "x1"), parse(&web, "x1"));
        assert_eq!(parse(&web, "x1").display_name.as_deref(), Some("Alice"));
    }

    #[test]
    fn unclear_answers_stay_empty() {
        for value in [
            json!(null),
            json!([]),
            json!({ "name": 3, "image_url": null, "images": [{}, 1] }),
            json!({ "name": "x1", "image_url": "http://plain.invalid/a" }),
        ] {
            assert_eq!(parse(&value, "x1"), SpotifyProfile::default());
        }
    }

    #[test]
    fn odd_account_ids_stay_one_segment() {
        assert_eq!(path_segment("a b/c").as_deref(), Some("a%20b%2Fc"));
        assert!(path_segment("").is_none());
    }
}
