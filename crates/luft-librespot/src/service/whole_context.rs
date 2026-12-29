use super::*;

pub(super) fn is_liked_songs(context_uri: &str) -> bool {
    context_uri.contains(":collection")
}

impl LibrespotService {
    // stored copy may be outdated
    pub async fn play_context_from_stored(
        &self,
        context_uri: &str,
        track_uri: Option<&str>,
        stored: Vec<MediaItem>,
    ) -> Result<(), ProviderError> {
        let known = stored.iter().filter(|item| is_playable_item_uri(&item.uri)).count();
        self.play_context_from_catalog(context_uri, track_uri, stored).await?;
        if known == 0 {
            return Ok(());
        }
        let this = self.clone();
        let context_uri = context_uri.trim().to_string();
        tokio::spawn(async move {
            // queue lands a bit later
            for _ in 0..30 {
                if this.context_uris_for(&context_uri).await.len() >= known {
                    break;
                }
                tokio::time::sleep(Duration::from_millis(100)).await;
            }
            if !this.context_uris_for(&context_uri).await.is_empty() {
                this.spawn_playlist_queue_expand();
            }
        });
        Ok(())
    }

    pub(super) async fn queue_all_liked_songs(&self, context_uri: &str, known: &[String]) {
        let Ok(session) = self.session_clone().await else { return };
        let Some(mut all) = crate::catalog::liked_track_uris(&session).await else { return };
        all.retain(|uri| is_playable_item_uri(uri));
        if !starts_with_known(&all, known) {
            return;
        }
        {
            let mut snapshot = self.shared.playback.write().await;
            if snapshot.context_uri.as_deref() != Some(context_uri) || snapshot.queue.context_uris != known {
                return;
            }
            let Some(current) = effective_cursor_uri(&snapshot) else { return };
            if !all.iter().any(|uri| same_item_uri(uri, &current)) {
                return;
            }
            let shuffle = snapshot.shuffle_enabled;
            info!(
                adapter = "librespot",
                phase = "queue-expand",
                context_uri,
                previous = known.len(),
                order = all.len(),
                shuffle,
                "all liked songs queued"
            );
            snapshot.queue.replace_upcoming(all, &current, shuffle);
        }
        spawn_queue_hydrate(Arc::clone(&self.shared));
        notify_playback(&self.shared).await;
    }
}

// sorted or filtered lists stay as they are, a few gaps are ok
fn starts_with_known(all: &[String], known: &[String]) -> bool {
    if all.len() <= known.len() {
        return false;
    }
    if let [only] = known {
        return all.contains(only);
    }
    let mut rest = all.iter().enumerate();
    let mut last = 0;
    for uri in known {
        let Some((index, _)) = rest.by_ref().find(|(_, candidate)| *candidate == uri) else {
            return false;
        };
        last = index;
    }
    last < known.len() + known.len() / 5 + 1
}

#[cfg(test)]
mod tests {
    use super::*;

    fn songs(numbers: impl IntoIterator<Item = usize>) -> Vec<String> {
        numbers.into_iter().map(|n| format!("spotify:track:{n:022}")).collect()
    }

    #[test]
    fn only_the_top_of_the_liked_songs_is_continued() {
        let all = songs(0..200);
        assert!(starts_with_known(&all, &songs(0..50)));
        assert!(starts_with_known(&all, &songs((0..50).filter(|n| n % 10 != 3))));
        assert!(starts_with_known(&all, &songs([120])));
        assert!(!starts_with_known(&all, &songs((0..50).rev())));
        assert!(!starts_with_known(&all, &songs((0..50).filter(|n| n % 5 == 0))));
        assert!(!starts_with_known(&all, &songs(0..200)));
        assert!(!starts_with_known(&all, &songs([0, 999])));
    }
}
