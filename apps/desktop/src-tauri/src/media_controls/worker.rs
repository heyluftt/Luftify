use std::sync::mpsc::{Receiver, Sender, channel};

use tauri::{AppHandle, Manager};
use tracing::{info, warn};
use windows::Win32::Foundation::HWND;

use super::{
    Update,
    now_playing::NowPlaying,
    session::{Request, Session},
};
use crate::tray::{TrayPlayerAction, emit_player_action};

struct MediaControls(Sender<Update>);

pub fn attach(app: &AppHandle) {
    let Some(hwnd) = app.get_webview_window("main").and_then(|window| window.hwnd().ok()) else {
        warn!("media controls skipped: no main window");
        return;
    };
    let hwnd = hwnd.0 as isize;
    let (sender, updates) = channel();
    let host = app.clone();
    // own thread, a slow media service must not block the window
    let started = std::thread::Builder::new().name("luftify-media-controls".into()).spawn(move || {
        let on_request = move |request| emit_player_action(&host, player_action(request));
        match Session::open(HWND(hwnd as *mut core::ffi::c_void), on_request) {
            Ok(session) => {
                info!("media controls ready");
                run(&session, &updates);
            }
            Err(error) => warn!(%error, "media controls unavailable"),
        }
    });
    if started.is_ok() {
        app.manage(MediaControls(sender));
    }
}

pub fn send(app: &AppHandle, update: Update) {
    if let Some(controls) = app.try_state::<MediaControls>() {
        let _ = controls.0.send(update);
    }
}

fn run(session: &Session, updates: &Receiver<Update>) {
    let mut player = None;
    let mut local = None;
    let mut shown: Option<NowPlaying> = None;
    while let Ok(first) = updates.recv() {
        for update in std::iter::once(first).chain(updates.try_iter()) {
            match update {
                Update::Player(now) => player = now,
                Update::Local(now) => local = now,
            }
        }
        let now = local.as_ref().or(player.as_ref());
        let result = match now {
            Some(now) => session.show(now, shown.as_ref()),
            None if shown.is_some() => session.close(),
            None => Ok(()),
        };
        if let Err(error) = result {
            warn!(%error, "media controls update failed");
        }
        shown = now.map(|now| now.shown_after(shown));
    }
}

fn player_action(request: Request) -> TrayPlayerAction {
    match request {
        Request::Play => TrayPlayerAction::Play,
        Request::Pause => TrayPlayerAction::Pause,
        Request::Previous => TrayPlayerAction::Previous,
        Request::Next => TrayPlayerAction::Next,
        Request::Seek(position) => TrayPlayerAction::Seek(u64::try_from(position.as_millis()).unwrap_or(u64::MAX)),
    }
}
