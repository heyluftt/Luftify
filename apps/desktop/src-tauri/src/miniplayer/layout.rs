//! Size and place of the mini player window, main thread only.
use std::sync::{Mutex, MutexGuard};

use luft_infrastructure::MiniPlayerSettings;
use tauri::{AppHandle, Manager, Monitor, PhysicalPosition, PhysicalSize, WebviewWindow};

use super::placement::{Area, Screen, best_screen, inside, lifted, reachable, resized, snapped};

const PANEL_HEIGHT: f64 = 264.0;
const SNAP: f64 = 12.0;
const FIRST_OFFSET: i32 = 40;

static LAYOUT: Mutex<Layout> = Mutex::new(Layout { size: None, scale: 1.0, expanded: false, lift: None });

struct Layout {
    /// logical, without the list
    size: Option<(f64, f64)>,
    scale: f64,
    expanded: bool,
    lift: Option<Lift>,
}

#[derive(Clone, Copy)]
struct Lift {
    from: i32,
    to: i32,
}

impl Layout {
    fn full(&self, size: (f64, f64)) -> (f64, f64) {
        (size.0, size.1 + if self.expanded { PANEL_HEIGHT * self.scale } else { 0.0 })
    }

    fn home(&self, y: i32) -> i32 {
        self.lift.filter(|lift| lift.to == y).map_or(y, |lift| lift.from)
    }
}

fn form_size(form: &str) -> (f64, f64) {
    match form {
        "bar" => (344.0, 68.0),
        "cover" => (256.0, 256.0),
        _ => (380.0, 132.0),
    }
}

fn scaled_size(settings: &MiniPlayerSettings) -> (f64, f64) {
    let (width, height) = form_size(&settings.form);
    (width * settings.scale, height * settings.scale)
}

pub fn reset() {
    let mut layout = lock();
    layout.size = None;
    layout.expanded = false;
    layout.lift = None;
}

pub fn open(window: &WebviewWindow, settings: &MiniPlayerSettings) -> tauri::Result<()> {
    let size = scaled_size(settings);
    {
        let mut layout = lock();
        layout.size = Some(size);
        layout.scale = settings.scale;
        layout.expanded = false;
        layout.lift = None;
    }
    let (x, y) = saved_place(window.app_handle(), settings, size);
    // twice: moving to another screen changes the scale, and that the size
    window.set_position(PhysicalPosition::new(x, y))?;
    let area = Area::sized(x, y, size, window.scale_factor()?);
    place(window, area)
}

pub fn update(window: &WebviewWindow, settings: &MiniPlayerSettings, expanded: Option<bool>) -> tauri::Result<()> {
    let mut layout = lock();
    let Some(old_size) = layout.size else {
        return Ok(());
    };
    let dpi = window.scale_factor()?;
    let position = window.outer_position()?;
    let old = Area::sized(position.x, layout.home(position.y), old_size, dpi);
    let size = scaled_size(settings);
    let mut new = Area::sized(old.x, old.y, size, dpi);
    let screen = best_screen(old.x, old.y, old_size, &screens(window.app_handle()));
    if let Some(screen) = screen {
        (new.x, new.y) = resized(old, new, screen.work);
    }
    layout.size = Some(size);
    layout.scale = settings.scale;
    layout.expanded = expanded.unwrap_or(layout.expanded);
    let home = new.y;
    new = Area::sized(new.x, new.y, layout.full(size), dpi);
    if let Some(screen) = screen.filter(|_| layout.expanded) {
        new.y = lifted(new, screen.work);
    }
    layout.lift = (new.y != home).then_some(Lift { from: home, to: new.y });
    drop(layout);
    place(window, new)
}

/// snaps, returns the place to remember
pub fn drop_here(window: &WebviewWindow) -> tauri::Result<Option<(i32, i32)>> {
    let mut layout = lock();
    let Some(size) = layout.size else {
        return Ok(None);
    };
    let size = layout.full(size);
    let dpi = window.scale_factor()?;
    let position = window.outer_position()?;
    let lift = layout.lift.filter(|lift| lift.to == position.y);
    layout.lift = lift;
    drop(layout);
    let (mut x, mut y) = (position.x, position.y);
    if let Some(screen) = best_screen(x, y, size, &screens(window.app_handle())) {
        (x, y) = snapped(Area::sized(x, y, size, dpi), screen.work, (SNAP * dpi).round() as i32);
    }
    if let Some(lift) = lift {
        y = lift.to;
    }
    if (x, y) != (position.x, position.y) {
        window.set_position(PhysicalPosition::new(x, y))?;
    }
    Ok(Some((x, lift.map_or(y, |lift| lift.from))))
}

fn saved_place(app: &AppHandle, settings: &MiniPlayerSettings, size: (f64, f64)) -> (i32, i32) {
    let screens = screens(app);
    let saved = settings.position_x.zip(settings.position_y);
    if let Some((x, y)) = saved
        && let Some(screen) = best_screen(x, y, size, &screens)
    {
        return reachable(Area::sized(x, y, size, screen.scale), screen.bounds);
    }
    let main = app
        .get_webview_window("main")
        .and_then(|window| window.current_monitor().ok().flatten())
        .map(|monitor| screen(&monitor))
        .or_else(|| screens.first().copied());
    let Some(main) = main else {
        return saved.unwrap_or((FIRST_OFFSET, FIRST_OFFSET));
    };
    let (x, y) = saved.unwrap_or((main.work.x + FIRST_OFFSET, main.work.y + FIRST_OFFSET));
    inside(Area::sized(x, y, size, main.scale), main.work)
}

fn place(window: &WebviewWindow, area: Area) -> tauri::Result<()> {
    let size = PhysicalSize::new(area.width.unsigned_abs(), area.height.unsigned_abs());
    if window.inner_size()? != size {
        window.set_size(size)?;
    }
    let position = PhysicalPosition::new(area.x, area.y);
    if window.outer_position()? != position {
        window.set_position(position)?;
    }
    Ok(())
}

fn screens(app: &AppHandle) -> Vec<Screen> {
    app.available_monitors().unwrap_or_default().iter().map(screen).collect()
}

fn screen(monitor: &Monitor) -> Screen {
    let area = |position: PhysicalPosition<i32>, size: PhysicalSize<u32>| Area {
        x: position.x,
        y: position.y,
        width: i32::try_from(size.width).unwrap_or(i32::MAX),
        height: i32::try_from(size.height).unwrap_or(i32::MAX),
    };
    let work = monitor.work_area();
    Screen {
        bounds: area(*monitor.position(), *monitor.size()),
        work: area(work.position, work.size),
        scale: monitor.scale_factor(),
    }
}

fn lock() -> MutexGuard<'static, Layout> {
    LAYOUT.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}
