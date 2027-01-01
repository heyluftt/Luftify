//! Media keys and the Windows media overlay.
mod now_playing;

#[cfg(windows)]
mod session;
#[cfg(windows)]
mod worker;

use luft_core::PlaybackState;
use tauri::AppHandle;

use crate::local_playback::LocalPlayback;
use now_playing::NowPlaying;

enum Update {
    Player(Option<NowPlaying>),
    Local(Option<NowPlaying>),
}

pub fn attach(app: &AppHandle) {
    #[cfg(windows)]
    worker::attach(app);
    #[cfg(not(windows))]
    let _ = app;
}

pub fn player_changed(app: &AppHandle, state: &PlaybackState) {
    send(app, Update::Player(NowPlaying::from_player(state)));
}

pub fn local_changed(app: &AppHandle, local: Option<&LocalPlayback>) {
    send(app, Update::Local(local.map(NowPlaying::from_local)));
}

fn send(app: &AppHandle, update: Update) {
    #[cfg(windows)]
    worker::send(app, update);
    #[cfg(not(windows))]
    let _ = (app, update);
}

/// same id as the shortcuts, else no name and icon
pub fn identify(app_id: &str) {
    #[cfg(windows)]
    {
        use windows::{Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID, core::HSTRING};
        let _ = unsafe { SetCurrentProcessExplicitAppUserModelID(&HSTRING::from(app_id)) };
    }
    #[cfg(not(windows))]
    let _ = app_id;
}
