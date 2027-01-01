//! Notices a game (or anything else) filling a screen, so the page can rest.
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

const EVENT: &str = "window://fullscreen-app";
const CHECK_EVERY: Duration = Duration::from_secs(2);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum FullscreenApp {
    None,
    /// on another screen, Luftify stays in view
    Elsewhere,
    Covering,
}

pub fn spawn(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last = FullscreenApp::None;
        loop {
            std::thread::sleep(CHECK_EVERY);
            let now = fullscreen_app(&app);
            crate::miniplayer::set_fullscreen_app(now != FullscreenApp::None);
            if now != last {
                last = now;
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.emit(EVENT, now);
                }
            }
        }
    });
}

#[cfg(not(windows))]
pub fn fullscreen_app(_app: &AppHandle) -> FullscreenApp {
    FullscreenApp::None
}

#[cfg(windows)]
pub fn fullscreen_app(app: &AppHandle) -> FullscreenApp {
    use windows::Win32::Graphics::Gdi::{MONITOR_DEFAULTTONEAREST, MonitorFromWindow};
    let Some(screen) = filled_screen() else {
        return FullscreenApp::None;
    };
    let own = app
        .get_webview_window("main")
        .and_then(|window| window.hwnd().ok())
        .map(|window| unsafe { MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST) });
    if own == Some(screen) { FullscreenApp::Covering } else { FullscreenApp::Elsewhere }
}

#[cfg(windows)]
static LAST_GAME: std::sync::atomic::AtomicIsize = std::sync::atomic::AtomicIsize::new(0);

/// a click into the mini player doesnt end the game
#[cfg(windows)]
fn filled_screen() -> Option<windows::Win32::Graphics::Gdi::HMONITOR> {
    use std::sync::atomic::Ordering;
    use windows::Win32::{Foundation::HWND, UI::WindowsAndMessaging::GetForegroundWindow};
    let front = unsafe { GetForegroundWindow() };
    let window = if crate::miniplayer::is_window(front) {
        HWND(LAST_GAME.load(Ordering::SeqCst) as *mut _)
    } else {
        front
    };
    let screen = screen_filled_by(window);
    LAST_GAME.store(if screen.is_some() { window.0 as isize } else { 0 }, Ordering::SeqCst);
    screen
}

#[cfg(windows)]
fn screen_filled_by(window: windows::Win32::Foundation::HWND) -> Option<windows::Win32::Graphics::Gdi::HMONITOR> {
    use windows::Win32::Foundation::RECT;
    use windows::Win32::Graphics::Gdi::{GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromWindow};
    use windows::Win32::UI::WindowsAndMessaging::{
        GetClassNameW, GetWindowRect, GetWindowThreadProcessId, IsZoomed,
    };
    unsafe {
        // maximised without a taskbar covers the screen too
        if window.is_invalid() || IsZoomed(window).as_bool() {
            return None;
        }
        let mut process = 0;
        GetWindowThreadProcessId(window, Some(&mut process));
        if process == std::process::id() {
            return None;
        }
        let mut name = [0u16; 64];
        let length = usize::try_from(GetClassNameW(window, &mut name)).unwrap_or(0);
        if is_shell(&String::from_utf16_lossy(&name[..length])) {
            return None;
        }
        let mut rect = RECT::default();
        let mut info = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
        let screen = MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST);
        let filled = GetWindowRect(window, &mut rect).is_ok()
            && GetMonitorInfoW(screen, &mut info).as_bool()
            && covers(rect, info.rcMonitor);
        filled.then_some(screen)
    }
}

/// Desktop, Alt+Tab and friends are as big as the screen.
#[cfg(windows)]
fn is_shell(class: &str) -> bool {
    matches!(
        class,
        "Progman" | "WorkerW" | "XamlExplorerHostIslandWindow" | "MultitaskingViewFrame" | "ForegroundStaging" | "Windows.UI.Core.CoreWindow"
    )
}

#[cfg(windows)]
fn covers(window: windows::Win32::Foundation::RECT, screen: windows::Win32::Foundation::RECT) -> bool {
    window.left <= screen.left && window.top <= screen.top && window.right >= screen.right && window.bottom >= screen.bottom
}

#[cfg(all(test, windows))]
mod tests {
    use super::{covers, is_shell};
    use windows::Win32::Foundation::RECT;

    #[test]
    fn a_game_fills_its_screen_and_the_desktop_does_not_count() {
        let screen = RECT { left: 2560, top: 0, right: 4480, bottom: 1080 };
        assert!(covers(screen, screen));
        assert!(!covers(RECT { bottom: 1040, ..screen }, screen));
        assert!(is_shell("WorkerW") && !is_shell("RiotWindowClass"));
    }
}
