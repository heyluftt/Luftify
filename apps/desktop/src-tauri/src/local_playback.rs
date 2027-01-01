//! What plays from "Lokale Musik". The main window owns it, other windows and Windows itself read it here.
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

const EVENT: &str = "local-playback://changed";
const ACTION_EVENT: &str = "local-playback://action";

static CURRENT: Mutex<Option<LocalPlayback>> = Mutex::new(None);

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalPlayback {
    pub title: String,
    pub folder: String,
    pub playing: bool,
    pub position_ms: u64,
    pub duration_ms: u64,
    pub volume: f64,
    pub can_previous: bool,
    pub can_next: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum LocalAction {
    PlayPause,
    Previous,
    Next,
    Seek { milliseconds: u64 },
    Volume { value: f64 },
}

pub fn current() -> Option<LocalPlayback> {
    CURRENT.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).clone()
}

#[tauri::command]
pub fn report_local_playback(app: AppHandle, playback: Option<LocalPlayback>) {
    {
        let mut current = CURRENT.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if *current == playback {
            return;
        }
        current.clone_from(&playback);
    }
    let _ = app.emit(EVENT, &playback);
    crate::media_controls::local_changed(&app, playback.as_ref());
}

#[tauri::command]
pub fn get_local_playback() -> Option<LocalPlayback> {
    current()
}

/// Runs in the main window, where the local player lives.
#[tauri::command]
pub fn send_local_action(app: AppHandle, action: LocalAction) {
    let _ = app.emit_to("main", ACTION_EVENT, action);
}
