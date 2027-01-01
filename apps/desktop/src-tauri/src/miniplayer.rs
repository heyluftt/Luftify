use luft_infrastructure::{MiniPlayerSettings, Settings};
use std::sync::atomic::{AtomicU32, Ordering};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tokio::sync::Mutex;
use tracing::{info, warn};

use crate::{error::CommandError, state::AppState};

mod auto_show;
mod input;
mod layout;
#[cfg(windows)]
mod overlay;
mod placement;

#[cfg(windows)]
pub use overlay::UnlockZone;

pub const MINIPLAYER_LABEL: &str = "miniplayer";
static OPENING: Mutex<()> = Mutex::const_new(());
static SAVING: Mutex<()> = Mutex::const_new(());
static DROPS: AtomicU32 = AtomicU32::new(0);

pub async fn set_expanded(app: &AppHandle, expanded: bool) -> Result<(), CommandError> {
    let Some(window) = app.get_webview_window(MINIPLAYER_LABEL) else {
        return Ok(());
    };
    let settings = load_settings(app).await?.miniplayer;
    on_main_thread(app, move || layout::update(&window, &settings, Some(expanded))).await
}

/// Each step is logged: a freeze on opening (once seen as "not responding")
/// then shows in the log where it stopped.
pub async fn show(app: &AppHandle) -> Result<(), CommandError> {
    let _opening = OPENING.lock().await;
    let started = std::time::Instant::now();
    let step = |name: &str| info!(step = name, elapsed_ms = started.elapsed().as_millis() as u64, "miniplayer opening");
    let settings = load_settings(app).await?.miniplayer;
    if let Some(window) = app.get_webview_window(MINIPLAYER_LABEL) {
        return window.show().map_err(|error| CommandError::internal(error.to_string()));
    }
    step("create");
    let mut builder = WebviewWindowBuilder::new(
        app,
        MINIPLAYER_LABEL,
        WebviewUrl::App("index.html".into()),
    )
    .additional_browser_args(crate::webview_args::BROWSER_ARGS);
    if let Some(directory) = crate::commands::accounts::webview_directory(app) {
        builder = builder.data_directory(directory);
    }
    let window = builder
        .title("Luftify")
        .decorations(false)
        .shadow(false)
        .transparent(true)
        .resizable(false)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build()
        .map_err(|error| CommandError::internal(error.to_string()))?;
    step("settings");
    let (target, wanted) = (window.clone(), settings.clone());
    on_main_thread(app, move || {
        layout::open(&target, &wanted)?;
        keep_on_top(&target, wanted.always_on_top)
    })
    .await?;
    step("input");
    input::apply(&window, settings.click_through).await?;
    step("show");
    window
        .show()
        .map_err(|error| CommandError::internal(error.to_string()))?;
    crate::tray::set_miniplayer_open(app, is_open(app));
    step("shown");
    Ok(())
}

pub fn is_open(app: &AppHandle) -> bool {
    app.get_webview_window(MINIPLAYER_LABEL).is_some()
}

pub async fn toggle(app: AppHandle) {
    let result = if is_open(&app) { hide(&app) } else { show(&app).await };
    if let Err(error) = result {
        warn!(error = ?error, "could not toggle the miniplayer");
    }
}

pub fn hide(app: &AppHandle) -> Result<(), CommandError> {
    if let Some(window) = app.get_webview_window(MINIPLAYER_LABEL) {
        // Release the WebView just like Alt+F4; hiding keeps its runtime alive.
        window
            .close()
            .map_err(|error| CommandError::internal(error.to_string()))?;
    }
    Ok(())
}

pub fn on_closed(app: &AppHandle) {
    layout::reset();
    #[cfg(windows)]
    overlay::forget_window();
    crate::tray::set_miniplayer_locked(app, false);
    crate::tray::set_miniplayer_open(app, false);
    auto_show::wake();
}

/// Where the lock badge sits, so resting the pointer there can unlock.
#[cfg(windows)]
pub fn set_unlock_zone(zone: Option<UnlockZone>) {
    overlay::set_zone(zone);
}

async fn apply_settings(app: &AppHandle, settings: &MiniPlayerSettings) -> Result<(), CommandError> {
    let Some(window) = app.get_webview_window(MINIPLAYER_LABEL) else {
        return Ok(());
    };
    let (target, wanted) = (window.clone(), settings.clone());
    on_main_thread(app, move || {
        layout::update(&target, &wanted, None)?;
        keep_on_top(&target, wanted.always_on_top)
    })
    .await?;
    input::apply(&window, settings.click_through).await
}

pub async fn save_position(app: &AppHandle, x: i32, y: i32) -> Result<(), CommandError> {
    let turn = DROPS.fetch_add(1, Ordering::SeqCst) + 1;
    input::mouse_released().await;
    if DROPS.load(Ordering::SeqCst) != turn {
        return Ok(());
    }
    let place = match app.get_webview_window(MINIPLAYER_LABEL) {
        Some(window) => on_main_thread(app, move || layout::drop_here(&window)).await?,
        None => None,
    };
    let (x, y) = place.unwrap_or((x, y));
    change_saved(app, |saved| {
        saved.position_x = Some(x);
        saved.position_y = Some(y);
    })
    .await?;
    Ok(())
}

pub async fn save_settings(
    app: &AppHandle,
    mut settings: MiniPlayerSettings,
) -> Result<MiniPlayerSettings, CommandError> {
    if !settings.scale.is_finite()
        || !(0.75..=1.5).contains(&settings.scale)
        || !(35..=100).contains(&settings.opacity_percent)
    {
        return Err(CommandError::internal("miniplayer settings are invalid"));
    }
    tidy(&mut settings);
    apply_settings(app, &settings).await?;
    auto_show::set_mode(&settings.auto_show);
    change_saved(app, |saved| {
        *saved = MiniPlayerSettings {
            position_x: saved.position_x,
            position_y: saved.position_y,
            ..settings
        };
    })
    .await
}

fn tidy(settings: &mut MiniPlayerSettings) {
    if !["bar", "card", "cover"].contains(&settings.form.as_str()) {
        settings.form = "card".into();
    }
    if !["never", "fullscreen", "minimized"].contains(&settings.auto_show.as_str()) {
        settings.auto_show = "never".into();
    }
}

pub async fn disable_click_through(app: AppHandle) {
    // Restore interaction even if storage is slow or unavailable.
    if let Some(window) = app.get_webview_window(MINIPLAYER_LABEL) {
        if let Err(error) = input::apply(&window, false).await {
            warn!(error = ?error, "could not restore miniplayer interaction");
        }
    }
    if let Err(error) = change_saved(&app, |saved| saved.click_through = false).await {
        warn!(error = ?error, "could not save the miniplayer unlock");
    }
}

async fn change_saved(
    app: &AppHandle,
    change: impl FnOnce(&mut MiniPlayerSettings),
) -> Result<MiniPlayerSettings, CommandError> {
    let _saving = SAVING.lock().await;
    let mut settings = load_settings(app).await?;
    let before = settings.miniplayer.clone();
    change(&mut settings.miniplayer);
    if settings.miniplayer != before {
        app.state::<AppState>()
            .database
            .get()
            .await
            .map_err(|error| CommandError::internal(error.to_string()))?
            .save_settings(&settings)
            .await
            .map_err(|error| CommandError::internal(error.to_string()))?;
        let _ = app.emit("settings://changed", ());
    }
    Ok(settings.miniplayer)
}

pub fn set_fullscreen_app(present: bool) {
    #[cfg(windows)]
    overlay::set_game(present);
    auto_show::set_fullscreen(present);
}

pub fn main_window_changed() {
    auto_show::wake();
}

#[cfg(windows)]
pub fn is_window(hwnd: windows::Win32::Foundation::HWND) -> bool {
    overlay::is_window(hwnd)
}

/// Hotkeys, topmost upkeep and the lock badge (see `overlay`).
pub fn start_overlay_watch(app: AppHandle) {
    auto_show::start(app.clone());
    #[cfg(windows)]
    overlay::start(app);
    #[cfg(not(windows))]
    let _ = app;
}

fn keep_on_top(window: &WebviewWindow, on_top: bool) -> tauri::Result<()> {
    window.set_always_on_top(on_top)?;
    #[cfg(windows)]
    overlay::track_window(window.hwnd()?, on_top);
    Ok(())
}

async fn on_main_thread<T: Send + 'static>(
    app: &AppHandle,
    work: impl FnOnce() -> tauri::Result<T> + Send + 'static,
) -> Result<T, CommandError> {
    let (send, receive) = tokio::sync::oneshot::channel();
    app.run_on_main_thread(move || {
        let _ = send.send(work());
    })
    .map_err(|error| CommandError::internal(error.to_string()))?;
    receive
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?
        .map_err(|error| CommandError::internal(error.to_string()))
}

async fn load_settings(app: &AppHandle) -> Result<Settings, CommandError> {
    let state = app.state::<AppState>();
    state
        .database
        .get()
        .await
        .map_err(|error| CommandError::internal(error.to_string()))?
        .settings()
        .await
        .map_err(|error| CommandError::internal(error.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unknown_choices_fall_back_instead_of_failing() {
        let mut settings = MiniPlayerSettings { form: "round".into(), auto_show: String::new(), ..Default::default() };
        tidy(&mut settings);
        assert_eq!((settings.form.as_str(), settings.auto_show.as_str()), ("card", "never"));
        let mut settings = MiniPlayerSettings { form: "bar".into(), auto_show: "minimized".into(), ..Default::default() };
        tidy(&mut settings);
        assert_eq!((settings.form.as_str(), settings.auto_show.as_str()), ("bar", "minimized"));
    }
}
