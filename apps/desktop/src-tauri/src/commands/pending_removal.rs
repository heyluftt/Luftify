use std::{
    sync::Mutex,
    time::{Duration, Instant},
};

use serde::Deserialize;

use super::library::validate_uri;
use crate::{error::CommandError, state::AppState};

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PendingRemoval {
    playlist_uri: String,
    playlist_entry_id: String,
    track_uri: String,
}

// page waits 30 s at most, older is left over from a reload
const FORGET_AFTER: Duration = Duration::from_secs(60);

static PENDING: Mutex<Option<(PendingRemoval, Instant)>> = Mutex::new(None);

fn swap(next: Option<PendingRemoval>, now: Instant) -> Option<PendingRemoval> {
    let next = next.map(|removal| (removal, now));
    std::mem::replace(&mut *PENDING.lock().unwrap_or_else(|lock| lock.into_inner()), next)
        .filter(|(_, since)| now.duration_since(*since) < FORGET_AFTER)
        .map(|(removal, _)| removal)
}

// sync on purpose, keeps set and undo in order
#[tauri::command]
pub fn set_pending_removal(removal: Option<PendingRemoval>) -> Result<(), CommandError> {
    if let Some(removal) = &removal {
        validate_uri(&removal.playlist_uri)?;
        validate_uri(&removal.track_uri)?;
    }
    swap(removal, Instant::now());
    Ok(())
}

pub(crate) async fn send_before_exit(state: &AppState) {
    let Some(removal) = swap(None, Instant::now()) else { return };
    let sent = state.provider.remove_track_from_playlist(
        &removal.playlist_uri,
        &removal.playlist_entry_id,
        &removal.track_uri,
    );
    if matches!(tokio::time::timeout(Duration::from_secs(4), sent).await, Ok(Ok(()))) {
        super::library::invalidate_playlist_after_mutation(state, &removal.playlist_uri).await;
    } else {
        tracing::warn!(adapter = "playlist", "pending removal could not be sent before exit");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_old_removal_is_not_sent() {
        let removal = PendingRemoval {
            playlist_uri: "spotify:playlist:night".into(),
            playlist_entry_id: String::new(),
            track_uri: "spotify:track:a".into(),
        };
        let now = Instant::now();
        swap(Some(removal.clone()), now);
        assert_eq!(swap(None, now + Duration::from_secs(31)), Some(removal.clone()));
        swap(Some(removal), now);
        assert_eq!(swap(None, now + FORGET_AFTER), None);
    }
}
