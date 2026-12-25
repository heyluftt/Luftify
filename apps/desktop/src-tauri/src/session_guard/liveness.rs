//! page and async runtime can hang while the main thread still answers
use std::sync::{
    Arc,
    atomic::{AtomicBool, AtomicI64, Ordering},
};
use tauri::{AppHandle, Manager};

use super::{GUARD, now_ms};

// hidden pages tick about once a minute
const PAGE_SILENT_AFTER_MS: i64 = 180_000;
const RUNTIME_STALLED_AFTER_MS: i64 = 8_000;

static PAGE_ALIVE_AT: AtomicI64 = AtomicI64::new(0);
static IN_VIEW: AtomicBool = AtomicBool::new(false);

pub fn page_alive() {
    PAGE_ALIVE_AT.store(now_ms(), Ordering::Release);
}

/// main thread only
pub(super) fn note_view(app: &AppHandle) {
    let seen = app
        .get_webview_window("main")
        .is_some_and(|window| window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(true));
    IN_VIEW.store(seen, Ordering::Release);
}

pub(super) struct PageWatch {
    counted_from: i64,
    silent_since: Option<i64>,
}

impl PageWatch {
    pub fn new(now: i64) -> Self {
        PAGE_ALIVE_AT.store(now, Ordering::Release);
        Self { counted_from: now, silent_since: None }
    }

    /// `restart`: the PC slept or the main thread hung, so the silence so far says nothing.
    pub fn check(&mut self, now: i64, restart: bool) {
        if restart || !IN_VIEW.load(Ordering::Acquire) {
            self.counted_from = now;
        }
        let Some(guard) = GUARD.get() else { return };
        let alive_at = PAGE_ALIVE_AT.load(Ordering::Acquire);
        match self.silent_since {
            Some(since) if alive_at > since => {
                self.silent_since = None;
                let length = alive_at - since;
                tracing::warn!(silent_ms = length, "page responding again");
                guard.update(|marker| {
                    marker.page_silent_since_ms = None;
                    marker.longest_hang_ms = marker.longest_hang_ms.max(length);
                });
            }
            None => {
                let since = alive_at.max(self.counted_from);
                if now - since > PAGE_SILENT_AFTER_MS {
                    self.silent_since = Some(since);
                    tracing::warn!(silent_ms = now - since, "page not responding");
                    guard.update(|marker| marker.page_silent_since_ms = Some(since));
                }
            }
            Some(_) => {}
        }
    }
}

#[derive(Default)]
pub(super) struct RuntimeProbe {
    pending: Arc<AtomicBool>,
    posted_at: i64,
    stalled: bool,
}

impl RuntimeProbe {
    pub fn check(&mut self, now: i64, slept: bool) {
        if slept {
            self.posted_at = now;
        }
        if self.pending.load(Ordering::Acquire) {
            let waiting = now - self.posted_at;
            if waiting > RUNTIME_STALLED_AFTER_MS && !self.stalled {
                self.stalled = true;
                tracing::warn!(waiting_ms = waiting, "async runtime not responding");
            }
            return;
        }
        if std::mem::take(&mut self.stalled) {
            tracing::warn!(stall_ms = now - self.posted_at, "async runtime responding again");
        }
        self.pending.store(true, Ordering::Release);
        self.posted_at = now;
        let answered = Arc::clone(&self.pending);
        tauri::async_runtime::spawn(async move { answered.store(false, Ordering::Release) });
    }
}
