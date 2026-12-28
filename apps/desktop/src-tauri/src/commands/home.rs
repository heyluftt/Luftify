use luft_core::{ArtistRelease, MediaItem};
use luft_infrastructure::{PlaylistUsage, TasteProfile};
use luft_librespot::{ReleaseArtist, ReleaseTaste};
use tauri::State;
use tracing::debug;

use crate::{error::CommandError, state::AppState};

const NEW_RELEASES: usize = 60;

#[tauri::command]
pub async fn get_playlist_usage(
    state: State<'_, AppState>,
) -> Result<Vec<PlaylistUsage>, CommandError> {
    state
        .database
        .get()
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?
        .playlist_usage(100)
        .await
        .map_err(|error| CommandError::internal(error.to_string()))
}

#[tauri::command]
pub async fn reset_playlist_usage(state: State<'_, AppState>) -> Result<(), CommandError> {
    state
        .database
        .get()
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?
        .clear_playlist_usage()
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?;
    state
        .listening_analytics
        .clear()
        .await
        .map_err(CommandError::internal)
}

#[tauri::command]
pub async fn get_taste_profile(state: State<'_, AppState>) -> Result<TasteProfile, CommandError> {
    if !state.listening_analytics.is_enabled() {
        return Ok(TasteProfile::default());
    }
    state
        .database
        .get()
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?
        .taste_profile(chrono::Utc::now().timestamp_millis())
        .await
        .map_err(|error| CommandError::internal(error.to_string()))
}

#[tauri::command]
pub async fn get_new_releases(
    muted: Vec<String>,
    unheard: Vec<String>,
    state: State<'_, AppState>,
) -> Result<Vec<ArtistRelease>, CommandError> {
    if !state.uses_librespot() {
        return Ok(Vec::new());
    }
    let mut taste = ReleaseTaste { muted_artists: muted.into_iter().collect(), unheard, ..Default::default() };
    if state.listening_analytics.is_enabled()
        && let Ok(database) = state.database.get().await
    {
        // without the history the library alone still gives a list
        if let Ok(profile) = database.taste_profile(chrono::Utc::now().timestamp_millis()).await {
            taste.artists = profile.artists.into_iter()
                .map(|artist| ReleaseArtist { uri: artist.uri, share: artist.share, direction: artist.direction })
                .collect();
        }
        taste.heard_albums = database.heard_albums().await.unwrap_or_default();
    }
    match state.librespot.get_new_releases(&taste, NEW_RELEASES).await {
        Ok(releases) => Ok(releases),
        Err(error) => {
            debug!(adapter = "librespot", error = %error, "new releases via librespot unavailable");
            Ok(Vec::new())
        }
    }
}

#[tauri::command]
pub async fn get_radio_tracks(seed: String, state: State<'_, AppState>) -> Result<Vec<MediaItem>, CommandError> {
    state.librespot.get_radio_tracks(&seed).await.map_err(Into::into)
}
