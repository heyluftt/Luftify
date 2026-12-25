//! Blur behind the main window for the Glas theme.
//!
//! Tauri's own blur effect sets an accent flag that makes Windows 11 drag the
//! window behind the pointer; the plain call does not.

#[cfg(windows)]
mod accent {
    use std::ffi::c_void;

    #[repr(C)]
    struct Accent {
        state: u32,
        flags: u32,
        color: u32,
        animation: u32,
    }

    #[repr(C)]
    struct Composition {
        attribute: u32,
        data: *mut Accent,
        size: usize,
    }

    #[link(name = "user32", kind = "raw-dylib")]
    unsafe extern "system" {
        fn SetWindowCompositionAttribute(hwnd: *mut c_void, data: *mut Composition) -> i32;
    }

    const BLUR_BEHIND: u32 = 3;
    const ACCENT_POLICY: u32 = 19;

    pub fn set(hwnd: *mut c_void, on: bool) -> bool {
        let mut accent = Accent { state: if on { BLUR_BEHIND } else { 0 }, flags: 0, color: 0, animation: 0 };
        let mut data = Composition { attribute: ACCENT_POLICY, data: &mut accent, size: size_of::<Accent>() };
        unsafe { SetWindowCompositionAttribute(hwnd, &mut data) != 0 }
    }
}

#[tauri::command]
pub fn set_window_glass(window: tauri::WebviewWindow, enabled: bool) -> Result<(), crate::error::CommandError> {
    #[cfg(windows)]
    {
        let hwnd = window.hwnd().map_err(|error| crate::error::CommandError::internal(error.to_string()))?;
        if accent::set(hwnd.0 as _, enabled) {
            return Ok(());
        }
    }
    #[cfg(not(windows))]
    let _ = (window, enabled);
    Err(crate::error::CommandError::internal("window.glassUnavailable"))
}
