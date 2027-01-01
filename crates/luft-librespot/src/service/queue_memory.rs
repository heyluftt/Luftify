use super::*;

#[derive(Debug, Clone, Default)]
pub struct QueueMemory {
    pub queued: Vec<MediaItem>,
    pub context_uri: Option<String>,
    pub context_uris: Vec<String>,
    /// last context song while a queued one plays
    pub anchor: Option<String>,
}

impl LibrespotService {
    pub async fn queue_memory(&self) -> QueueMemory {
        let snapshot = self.shared.playback.read().await;
        let queue = &snapshot.queue;
        let current = effective_cursor_uri(&snapshot).unwrap_or_default();
        let anchor = queue.context_anchor(&current);
        QueueMemory {
            queued: queue.explicit.iter().map(|entry| entry.item.clone()).collect(),
            context_uri: snapshot.context_uri.clone(),
            context_uris: queue.context_uris.clone(),
            anchor: (!same_item_uri(&anchor, &current)).then_some(anchor),
        }
    }

    pub async fn restore_queued(&self, queued: Vec<MediaItem>, anchor: Option<&str>) {
        {
            let mut snapshot = self.shared.playback.write().await;
            restore_into(&mut snapshot, queued, anchor);
        }
        spawn_queue_hydrate(Arc::clone(&self.shared));
        notify_playback(&self.shared).await;
    }
}

fn restore_into(snapshot: &mut PlaybackSnapshot, queued: Vec<MediaItem>, anchor: Option<&str>) {
    if snapshot.queue.explicit.is_empty() {
        for item in queued.into_iter().filter(|item| is_playable_item_uri(&item.uri)) {
            snapshot.queue.remember_item(&item);
            snapshot.queue.push_explicit(item);
        }
    }
    let Some(anchor) = anchor.filter(|_| !snapshot.shuffle_enabled && snapshot.queue.history.is_empty()) else {
        return;
    };
    let current = effective_cursor_uri(snapshot).unwrap_or_default();
    snapshot.queue.push_history(anchor);
    snapshot.queue.reshuffle_upcoming(&current, false);
}

/// titles get loaded later
pub fn unnamed_items(uris: &[String]) -> Vec<MediaItem> {
    uris.iter().map(|uri| loading_item(uri)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const A: &str = "spotify:track:3n3Ppam7vgaVa1iaRUc9Lp";
    const B: &str = "spotify:track:4cOdK2wGLETKBW3PvgPWqT";
    const C: &str = "spotify:track:7ouMYWpwJ422jRcDASZB7P";
    const QUEUED: &str = "spotify:track:5ChkMS8OtdzJeqyybCc9R5";

    fn visible(snapshot: &PlaybackSnapshot) -> Vec<String> {
        snapshot.queue.visible().into_iter().map(|entry| entry.item.uri).collect()
    }

    #[test]
    fn queued_songs_come_back_before_the_context() {
        let mut snapshot = PlaybackSnapshot::default();
        snapshot.current_item = Some(loading_item(A));
        snapshot.queue.replace_upcoming(vec![A.into(), B.into(), C.into()], A, false);
        restore_into(&mut snapshot, unnamed_items(&[QUEUED.into(), C.into()]), None);
        assert_eq!(visible(&snapshot), [QUEUED, C, B, C]);
        restore_into(&mut snapshot, unnamed_items(&[QUEUED.into()]), None);
        assert_eq!(snapshot.queue.explicit.len(), 2);
    }

    #[test]
    fn the_context_goes_on_after_a_queued_song() {
        let mut snapshot = PlaybackSnapshot::default();
        snapshot.current_item = Some(loading_item(QUEUED));
        snapshot.queue.replace_upcoming(vec![A.into(), B.into(), C.into()], QUEUED, false);
        restore_into(&mut snapshot, Vec::new(), Some(B));
        assert_eq!(visible(&snapshot), [C]);
    }
}
