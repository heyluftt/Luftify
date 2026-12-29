use std::{
    future::pending,
    sync::{Mutex, MutexGuard, PoisonError},
};
use tokio::sync::watch;

pub(crate) struct LoginControl {
    running: Mutex<Option<Running>>,
    closing: watch::Sender<bool>,
}

struct Running {
    cancel: watch::Sender<bool>,
    url: Option<String>,
    answered: bool,
}

impl LoginControl {
    pub(crate) fn new() -> Self {
        Self {
            running: Mutex::new(None),
            closing: watch::channel(false).0,
        }
    }

    pub(crate) fn begin(&self) -> Option<LoginAttempt<'_>> {
        let mut running = self.running();
        if running.is_some() {
            return None;
        }
        *running = Some(Running {
            cancel: watch::channel(false).0,
            url: None,
            answered: false,
        });
        Some(LoginAttempt { control: self })
    }

    pub(crate) fn cancel(&self) {
        if let Some(running) = self.running().as_ref() {
            running.cancel.send_replace(true);
        }
    }

    pub(crate) fn is_running(&self) -> bool {
        self.running().is_some()
    }

    /// final, the app is going away
    pub(crate) fn close(&self) {
        self.closing.send_replace(true);
    }

    pub(crate) fn url(&self) -> Option<String> {
        self.running().as_ref()?.url.clone()
    }

    /// ignores a login still waiting its turn
    pub(crate) fn connect_signal(&self) -> StopSignal {
        self.signal(|running| running.answered)
    }

    fn signal(&self, counts: impl Fn(&Running) -> bool) -> StopSignal {
        StopSignal {
            cancel: self
                .running()
                .as_ref()
                .filter(|running| counts(running))
                .map(|running| running.cancel.subscribe()),
            closing: self.closing.subscribe(),
        }
    }

    fn running(&self) -> MutexGuard<'_, Option<Running>> {
        self.running.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

pub(crate) struct LoginAttempt<'a> {
    control: &'a LoginControl,
}

impl LoginAttempt<'_> {
    pub(crate) fn stop_signal(&self) -> StopSignal {
        self.control.signal(|_| true)
    }

    pub(super) fn waiting_at(&self, url: &str) {
        if let Some(running) = self.control.running().as_mut() {
            running.url = Some(url.to_owned());
        }
    }

    pub(super) fn answered(&self) {
        if let Some(running) = self.control.running().as_mut() {
            running.url = None;
            running.answered = true;
        }
    }
}

impl Drop for LoginAttempt<'_> {
    fn drop(&mut self) {
        *self.control.running() = None;
    }
}

pub(crate) struct StopSignal {
    cancel: Option<watch::Receiver<bool>>,
    closing: watch::Receiver<bool>,
}

impl StopSignal {
    pub(crate) async fn raised(&mut self) {
        let Self { cancel, closing } = self;
        tokio::select! {
            () = async {
                let cancelled = match cancel {
                    Some(cancel) => cancel.wait_for(|stop| *stop).await.is_ok(),
                    None => false,
                };
                if !cancelled {
                    pending().await
                }
            } => {}
            () = async { let _ = closing.wait_for(|stop| *stop).await; } => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    async fn raised(mut signal: StopSignal) -> bool {
        tokio::time::timeout(Duration::from_millis(50), signal.raised())
            .await
            .is_ok()
    }

    #[tokio::test]
    async fn the_link_lives_only_while_the_browser_is_awaited() {
        let control = LoginControl::new();
        assert!(control.url().is_none());
        let attempt = control.begin().unwrap();
        assert!(control.begin().is_none());
        attempt.waiting_at("https://example.invalid/");
        assert!(control.url().is_some());
        attempt.answered();
        assert!(control.url().is_none());
        drop(attempt);
        assert!(control.begin().is_some());
    }

    #[tokio::test]
    async fn cancelling_leaves_a_foreign_connect_alone() {
        let control = LoginControl::new();
        let attempt = control.begin().unwrap();
        let foreign = control.connect_signal();
        control.cancel();
        assert!(raised(attempt.stop_signal()).await);
        assert!(!raised(foreign).await);
        attempt.answered();
        assert!(raised(control.connect_signal()).await);
        drop(attempt);
        let finished = control.begin().unwrap();
        finished.answered();
        let leftover = control.connect_signal();
        drop(finished);
        assert!(!raised(leftover).await);
        assert!(!raised(control.connect_signal()).await);
        control.close();
        assert!(raised(control.connect_signal()).await);
        assert!(raised(control.begin().unwrap().stop_signal()).await);
    }
}
