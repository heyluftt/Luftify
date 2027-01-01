use tracing::{info, warn};

// ABOVE_NORMAL only, games still go first
#[cfg(windows)]
pub(crate) fn raise() {
    use windows::Win32::System::Threading::{GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_ABOVE_NORMAL};
    match unsafe { SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_ABOVE_NORMAL) } {
        Ok(()) => info!(adapter = "librespot", phase = "audio-priority", priority = "above-normal", "player thread raised"),
        Err(error) => warn!(adapter = "librespot", phase = "audio-priority", %error, "player thread keeps normal priority"),
    }
}

#[cfg(not(windows))]
pub(crate) fn raise() {}
