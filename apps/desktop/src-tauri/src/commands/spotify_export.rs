//! Spotify's "Extended streaming history" as part of the listening stats.
mod files;

use std::sync::{
    Arc,
    atomic::{AtomicBool, Ordering},
};

use luft_infrastructure::{ExportImport, ExportStatus};
use serde::Serialize;
use tauri::{AppHandle, Emitter, State, WebviewWindow};
use tracing::info;

use crate::{error::CommandError, import_details, state::AppState};

static IMPORTING: AtomicBool = AtomicBool::new(false);

struct Importing;

impl Importing {
    fn begin() -> Option<Self> {
        (!IMPORTING.swap(true, Ordering::SeqCst)).then_some(Self)
    }
}

impl Drop for Importing {
    fn drop(&mut self) {
        IMPORTING.store(false, Ordering::SeqCst);
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryImport {
    /// `imported`, `cancelled`, `basicOnly`, `noHistory` or `unreadable`
    outcome: &'static str,
    files: usize,
    #[serde(flatten)]
    counts: ExportImport,
}

impl HistoryImport {
    fn without(outcome: &'static str) -> Self {
        Self { outcome, files: 0, counts: ExportImport::default() }
    }
}

#[tauri::command]
pub async fn import_spotify_history(
    app: AppHandle,
    window: WebviewWindow,
    state: State<'_, AppState>,
) -> Result<HistoryImport, CommandError> {
    let Some(_importing) = Importing::begin() else {
        return Err(CommandError::internal("an import is already running"));
    };
    let picked = tauri::async_runtime::spawn_blocking(move || pick(&window).map(|paths| files::read(&paths)))
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?;
    let Some(picked) = picked else {
        return Ok(HistoryImport::without("cancelled"));
    };
    if picked.files == 0 {
        let outcome = match (picked.basic, picked.unreadable) {
            (1.., _) => "basicOnly",
            (0, 1..) => "unreadable",
            _ => "noHistory",
        };
        return Ok(HistoryImport::without(outcome));
    }
    let database = state.database.get().await.map_err(|error| CommandError::internal(error.to_string()))?;
    let mut counts = database
        .import_spotify_export(&picked.plays)
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?;
    counts.ignored += picked.ignored;
    info!(
        phase = "spotify-export",
        files = picked.files,
        imported = counts.imported,
        already_known = counts.already_known,
        overlapping = counts.overlapping,
        ignored = counts.ignored,
        "streaming history imported"
    );
    let _ = app.emit("analytics://changed", ());
    if !state.mock_mode {
        import_details::spawn(app, state.database.clone(), Arc::clone(&state.librespot), std::time::Duration::ZERO);
    }
    Ok(HistoryImport { outcome: "imported", files: picked.files, counts })
}

#[tauri::command]
pub async fn get_spotify_history_status(state: State<'_, AppState>) -> Result<ExportStatus, CommandError> {
    state
        .database
        .get()
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?
        .spotify_export_status()
        .await
        .map_err(|error| CommandError::internal(error.to_string()))
}

#[tauri::command]
pub async fn remove_spotify_history(app: AppHandle, state: State<'_, AppState>) -> Result<u64, CommandError> {
    let Some(_importing) = Importing::begin() else {
        return Err(CommandError::internal("an import is already running"));
    };
    let removed = state
        .database
        .get()
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?
        .remove_spotify_export()
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?;
    info!(phase = "spotify-export", removed, "imported streaming history removed");
    let _ = app.emit("analytics://changed", ());
    Ok(removed)
}

#[cfg(windows)]
fn pick(window: &WebviewWindow) -> Option<Vec<std::path::PathBuf>> {
    rfd::FileDialog::new().set_parent(window).add_filter("Spotify", &["zip", "json"]).pick_files()
}

#[cfg(not(windows))]
fn pick(_window: &WebviewWindow) -> Option<Vec<std::path::PathBuf>> {
    None
}
