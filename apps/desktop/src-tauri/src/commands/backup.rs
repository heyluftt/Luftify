use std::{path::PathBuf, time::Duration};

use luft_infrastructure::{BackupError, DatabaseHandle, backup_dir};
use serde::Serialize;
use tauri::{AppHandle, State, WebviewWindow};
use tracing::{info, warn};

use super::accounts::account_action_guard;
use crate::{
    error::CommandError,
    game_watch::{FullscreenApp, fullscreen_app},
    state::AppState,
};

const FIRST_AFTER: Duration = Duration::from_secs(5 * 60);
const CHECK_EVERY: Duration = Duration::from_secs(10 * 60);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupStatus {
    last_ms: Option<i64>,
}

pub fn keep_backing_up(app: AppHandle, database: DatabaseHandle) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(FIRST_AFTER).await;
        loop {
            let probe = app.clone();
            let screen = tauri::async_runtime::spawn_blocking(move || fullscreen_app(&probe)).await;
            if matches!(screen, Ok(FullscreenApp::None)) {
                match database.daily_backup().await {
                    Ok(Some(path)) => info!(path = %path.display(), "daily database backup written"),
                    Ok(None) => {}
                    Err(error) => warn!(error = %error, "daily database backup unavailable"),
                }
            }
            tokio::time::sleep(CHECK_EVERY).await;
        }
    });
}

#[tauri::command]
pub async fn get_backup_status(state: State<'_, AppState>) -> Result<BackupStatus, CommandError> {
    Ok(BackupStatus { last_ms: state.database.last_backup_ms().await })
}

/// false: dialog closed
#[tauri::command]
pub async fn save_backup(window: WebviewWindow, state: State<'_, AppState>) -> Result<bool, CommandError> {
    let name = format!("Luftify {}.db", chrono::Local::now().format("%Y-%m-%d"));
    let Some(target) = choose(move || pick_target(&window, &name)).await? else {
        return Ok(false);
    };
    state.database.save_copy(&target).await.map_err(failed)?;
    Ok(true)
}

/// returns only if nothing was restored
#[tauri::command]
pub async fn restore_backup(app: AppHandle, window: WebviewWindow, state: State<'_, AppState>) -> Result<(), CommandError> {
    let _guard = account_action_guard()?;
    if state.lifecycle.is_exiting() {
        return Ok(());
    }
    let folder = backup_dir(&state.paths.database);
    let Some(source) = choose(move || pick_source(&window, folder)).await? else {
        return Ok(());
    };
    state.database.prepare_restore(&source).await.map_err(failed)?;
    info!("backup checked, restarting to restore it");
    crate::lifecycle::prepare_exit(&app).await;
    app.restart()
}

fn failed(error: BackupError) -> CommandError {
    warn!(error = %error, "database backup failed");
    CommandError::internal(match error {
        BackupError::NoSpace => "backup.noSpace",
        BackupError::NotABackup => "backup.notABackup",
        BackupError::Database(_) | BackupError::Io(_) => "backup.failed",
    })
}

async fn choose(dialog: impl FnOnce() -> Option<PathBuf> + Send + 'static) -> Result<Option<PathBuf>, CommandError> {
    tauri::async_runtime::spawn_blocking(dialog).await.map_err(|error| CommandError::internal(error.to_string()))
}

#[cfg(windows)]
fn pick_target(window: &WebviewWindow, name: &str) -> Option<PathBuf> {
    rfd::FileDialog::new().set_parent(window).add_filter("Luftify", &["db"]).set_file_name(name).save_file()
}

#[cfg(windows)]
fn pick_source(window: &WebviewWindow, folder: PathBuf) -> Option<PathBuf> {
    let mut dialog = rfd::FileDialog::new().set_parent(window).add_filter("Luftify", &["db"]);
    if folder.is_dir() {
        dialog = dialog.set_directory(folder);
    }
    dialog.pick_file()
}

#[cfg(not(windows))]
fn pick_target(_window: &WebviewWindow, _name: &str) -> Option<PathBuf> {
    None
}

#[cfg(not(windows))]
fn pick_source(_window: &WebviewWindow, _folder: PathBuf) -> Option<PathBuf> {
    None
}
