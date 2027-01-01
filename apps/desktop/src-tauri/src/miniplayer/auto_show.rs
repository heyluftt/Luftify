//! Opens the mini player by itself, and closes again only what it opened.
use std::sync::atomic::{AtomicBool, AtomicU8, Ordering};
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager};
use tokio::sync::Notify;
use tracing::warn;

use crate::state::AppState;

static WAKE: Notify = Notify::const_new();
static MODE: AtomicU8 = AtomicU8::new(0);
static FULLSCREEN: AtomicBool = AtomicBool::new(false);

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
enum Mode {
    #[default]
    Never,
    Fullscreen,
    Minimized,
}

impl Mode {
    // a starting game needs the pc for itself first
    fn open_delay(self) -> Duration {
        if self == Self::Fullscreen { Duration::from_secs(4) } else { Duration::ZERO }
    }

    fn close_delay(self) -> Duration {
        if self == Self::Fullscreen { Duration::from_secs(5) } else { Duration::ZERO }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Step {
    Show,
    Hide,
}

pub fn set_mode(name: &str) {
    let mode = match name {
        "fullscreen" => Mode::Fullscreen,
        "minimized" => Mode::Minimized,
        _ => Mode::Never,
    };
    MODE.store(mode as u8, Ordering::SeqCst);
    wake();
}

pub fn set_fullscreen(present: bool) {
    FULLSCREEN.store(present, Ordering::SeqCst);
    wake();
}

pub fn wake() {
    WAKE.notify_one();
}

pub fn start(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        match super::load_settings(&app).await {
            Ok(settings) => set_mode(&settings.miniplayer.auto_show),
            Err(error) => warn!(error = ?error, "could not read the miniplayer settings"),
        }
        let mut phase = Phase::default();
        loop {
            WAKE.notified().await;
            if app.state::<AppState>().lifecycle.is_exiting() {
                break;
            }
            let mode = match MODE.load(Ordering::SeqCst) {
                1 => Mode::Fullscreen,
                2 => Mode::Minimized,
                _ => Mode::Never,
            };
            let active = match mode {
                Mode::Never => false,
                Mode::Fullscreen => FULLSCREEN.load(Ordering::SeqCst),
                Mode::Minimized => main_window_away(&app),
            };
            let result = match phase.step(mode, active, super::is_open(&app), Instant::now()) {
                Some(Step::Show) => super::show(&app).await,
                Some(Step::Hide) => super::hide(&app),
                None => Ok(()),
            };
            if let Err(error) = result {
                warn!(error = ?error, "could not switch the miniplayer automatically");
            }
        }
    });
}

fn main_window_away(app: &AppHandle) -> bool {
    app.get_webview_window("main").is_some_and(|window| {
        !window.is_visible().unwrap_or(true) || window.is_minimized().unwrap_or(false)
    })
}

#[derive(Debug, Default)]
struct Phase {
    mode: Mode,
    since: Option<Instant>,
    gone: Option<Instant>,
    opened: bool,
    dismissed: bool,
    was_open: bool,
}

impl Phase {
    fn step(&mut self, mode: Mode, active: bool, open: bool, now: Instant) -> Option<Step> {
        if mode != self.mode {
            *self = Self {
                mode,
                since: active.then_some(now),
                // started in the tray, nobody minimized anything
                dismissed: active && mode == Mode::Minimized,
                was_open: open,
                ..Self::default()
            };
        }
        if self.was_open && !open {
            self.dismissed = true;
            self.opened = false;
        }
        self.was_open = open;
        if !active {
            self.since?;
            if now - *self.gone.get_or_insert(now) < mode.close_delay() {
                return None;
            }
            let hide = self.opened && open;
            *self = Self { mode, ..Self::default() };
            return hide.then_some(Step::Hide);
        }
        self.gone = None;
        if self.since.is_none() {
            self.since = Some(now);
            self.dismissed = false;
        }
        if open || self.dismissed || self.since.is_some_and(|since| now - since < mode.open_delay()) {
            return None;
        }
        self.opened = true;
        self.was_open = true;
        Some(Step::Show)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Clock {
        start: Instant,
        phase: Phase,
    }

    impl Clock {
        fn new() -> Self {
            Self { start: Instant::now(), phase: Phase::default() }
        }

        fn at(&mut self, seconds: u64, mode: Mode, active: bool, open: bool) -> Option<Step> {
            self.phase.step(mode, active, open, self.start + Duration::from_secs(seconds))
        }
    }

    #[test]
    fn opens_after_a_moment_and_closes_once_the_game_is_gone() {
        let mut clock = Clock::new();
        let game = Mode::Fullscreen;
        assert_eq!(clock.at(0, game, true, false), None);
        assert_eq!(clock.at(2, game, true, false), None);
        assert_eq!(clock.at(4, game, true, false), Some(Step::Show));
        assert_eq!(clock.at(6, game, false, true), None);
        assert_eq!(clock.at(8, game, true, true), None);
        assert_eq!(clock.at(10, game, false, true), None);
        assert_eq!(clock.at(16, game, false, true), Some(Step::Hide));
        assert_eq!(clock.at(18, game, false, false), None);
    }

    #[test]
    fn closed_by_hand_stays_closed_until_the_next_game() {
        let mut clock = Clock::new();
        let game = Mode::Fullscreen;
        clock.at(0, game, true, false);
        assert_eq!(clock.at(4, game, true, false), Some(Step::Show));
        assert_eq!(clock.at(6, game, true, true), None);
        assert_eq!(clock.at(8, game, true, false), None);
        assert_eq!(clock.at(20, game, true, false), None);
        clock.at(22, game, false, false);
        clock.at(28, game, false, false);
        clock.at(30, game, true, false);
        assert_eq!(clock.at(34, game, true, false), Some(Step::Show));
    }

    #[test]
    fn a_player_opened_by_hand_is_left_alone() {
        let mut clock = Clock::new();
        let tray = Mode::Minimized;
        assert_eq!(clock.at(0, tray, false, true), None);
        assert_eq!(clock.at(1, tray, true, true), None);
        assert_eq!(clock.at(2, tray, false, true), None);
        assert_eq!(clock.at(3, tray, false, false), None);
        assert_eq!(clock.at(4, tray, true, false), Some(Step::Show));
        assert_eq!(clock.at(5, tray, false, true), Some(Step::Hide));
    }

    #[test]
    fn a_start_in_the_tray_opens_nothing() {
        let mut clock = Clock::new();
        assert_eq!(clock.at(0, Mode::Minimized, true, false), None);
        assert_eq!(clock.at(9, Mode::Minimized, true, false), None);
        assert_eq!(clock.at(10, Mode::Minimized, false, false), None);
        assert_eq!(clock.at(11, Mode::Minimized, true, false), Some(Step::Show));
    }
}
