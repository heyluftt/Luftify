use super::*;
use crate::oauth::{self, Language, failure};

const SHUTDOWN_PATIENCE: Duration = Duration::from_secs(5);

impl LibrespotService {
    /// `on_answer`: browser is back, not connected yet
    pub async fn login_and_connect(
        self: &Arc<Self>,
        language: Option<&str>,
        on_answer: impl Fn(),
    ) -> Result<LibrespotStatus, ProviderError> {
        let login = &self.shared.login;
        let attempt = login.begin().ok_or_else(|| rejected(failure::GENERIC))?;
        let mut stop = attempt.stop_signal();
        let _guard = tokio::select! {
            biased;
            () = stop.raised() => return Err(rejected(failure::CANCELLED)),
            guard = self.shared.connect_lock.lock() => guard,
        };
        let before = self.status().await;
        self.set_status(
            LibrespotPhase::Authenticating,
            credentials_exist(&self.shared.cache_dir),
            None,
            Some("Browser wird für die Spotify-Anmeldung geöffnet …"),
        )
        .await;
        let token = tokio::select! {
            biased;
            () = stop.raised() => Err(failure::CANCELLED),
            token = oauth::request(
                SPOTIFY_DESKTOP_CLIENT_ID,
                OAUTH_REDIRECT_URI,
                OAUTH_SCOPES,
                language.map(Language::from_tag),
                &attempt,
                on_answer,
            ) => token,
        };
        match token {
            Ok(token) => {
                let result = self
                    .connect_with_credentials(Credentials::with_access_token(token))
                    .await;
                let wrong_account = matches!(
                    &result,
                    Err(ProviderError::ActionRejected { message, .. }) if message == failure::WRONG_ACCOUNT
                );
                // cancelled late or wrong account, bring the old session back
                if before.phase == LibrespotPhase::Ready
                    && (wrong_account || self.status().await.phase == LibrespotPhase::Disconnected)
                {
                    let service = Arc::clone(self);
                    tokio::spawn(async move {
                        let restored = service.connect_if_possible().await;
                        // keep the reason visible
                        if let (true, Ok(status)) = (wrong_account, restored) {
                            service
                                .set_status(
                                    status.phase,
                                    status.credentials_present,
                                    status.username,
                                    Some(failure::WRONG_ACCOUNT),
                                )
                                .await;
                        }
                    });
                }
                result
            }
            Err(failure::CANCELLED) => {
                info!(adapter = "librespot", "login cancelled");
                self.status_before_login(before).await;
                Err(rejected(failure::CANCELLED))
            }
            Err(key) => {
                warn!(error = key, adapter = "librespot", "oauth login failed");
                self.status_after_failed_login(key).await;
                Err(rejected(key))
            }
        }
    }

    pub async fn cancel_login(&self) -> LibrespotStatus {
        self.shared.login.cancel();
        let deadline = Instant::now() + Duration::from_secs(2);
        while self.shared.login.is_running() && Instant::now() < deadline {
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        self.status().await
    }

    #[must_use]
    pub fn login_url(&self) -> Option<String> {
        self.shared.login.url()
    }

    pub async fn reopen_login(&self) -> bool {
        match self.login_url() {
            Some(url) => oauth::open_browser(url).await,
            None => false,
        }
    }

    /// for good, call `shutdown` after
    pub fn stop_connecting(&self) {
        self.shared.login.close();
    }

    pub async fn shutdown(&self) {
        self.shared.local_audio.stop();
        self.stop_connecting();
        let guard = tokio::time::timeout(SHUTDOWN_PATIENCE, self.shared.connect_lock.lock()).await;
        if guard.is_err() {
            warn!(adapter = "librespot", "shutdown did not wait for a stuck connect");
        }
        self.shutdown_session().await;
        self.mark_disconnected().await;
    }

    async fn status_before_login(&self, before: LibrespotStatus) {
        let restores = match before.phase {
            LibrespotPhase::Ready | LibrespotPhase::NoPremium => true,
            LibrespotPhase::Error => before.credentials_present,
            _ => false,
        };
        if restores {
            self.set_status(
                before.phase,
                before.credentials_present,
                before.username,
                before.message.as_deref(),
            )
            .await;
        } else {
            self.status_without_session().await;
        }
    }

    pub(super) async fn status_without_session(&self) {
        let credentials_present = credentials_exist(&self.shared.cache_dir);
        self.set_status(
            if credentials_present {
                LibrespotPhase::Disconnected
            } else {
                LibrespotPhase::NeedsLogin
            },
            credentials_present,
            None,
            None,
        )
        .await;
    }

    async fn status_after_failed_login(&self, key: &str) {
        let credentials_present = credentials_exist(&self.shared.cache_dir);
        let active_user = self
            .shared
            .session
            .lock()
            .await
            .as_ref()
            .filter(|active| !active.session.is_invalid())
            .and_then(|active| nonempty_username(active.session.username()));
        self.set_status(
            if active_user.is_some() {
                LibrespotPhase::Ready
            } else if credentials_present {
                LibrespotPhase::Error
            } else {
                LibrespotPhase::NeedsLogin
            },
            credentials_present,
            active_user,
            Some(key),
        )
        .await;
    }
}

fn rejected(key: &str) -> ProviderError {
    ProviderError::ActionRejected {
        message: key.into(),
        retryable: true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn a_login_stuck_behind_another_connect_can_be_cancelled() {
        let root = tempfile::tempdir().unwrap();
        let service = LibrespotService::new(root.path().join("Librespot"));
        let busy = service.shared.connect_lock.lock().await;
        let login = tokio::spawn({
            let service = Arc::clone(&service);
            async move { service.login_and_connect(None, || {}).await }
        });
        while !service.shared.login.is_running() {
            tokio::task::yield_now().await;
        }
        let status = service.cancel_login().await;
        assert_eq!(status.phase, LibrespotPhase::NeedsLogin);
        assert!(!service.shared.login.is_running());
        assert!(matches!(
            login.await.unwrap(),
            Err(ProviderError::ActionRejected { message, .. }) if message == failure::CANCELLED
        ));
        drop(busy);
    }

    #[tokio::test]
    async fn cancelling_brings_back_what_was_there_before() {
        let root = tempfile::tempdir().unwrap();
        let service = LibrespotService::new(root.path().join("Librespot"));
        let status = |phase, message: &str| LibrespotStatus {
            phase,
            message: Some(message.into()),
            ..LibrespotStatus::needs_login()
        };
        service
            .status_before_login(status(LibrespotPhase::NoPremium, NO_PREMIUM_MESSAGE))
            .await;
        assert_eq!(service.status().await.phase, LibrespotPhase::NoPremium);
        service
            .status_before_login(status(LibrespotPhase::Error, failure::TIMEOUT))
            .await;
        let after = service.status().await;
        assert_eq!(after.phase, LibrespotPhase::NeedsLogin);
        assert!(after.message.is_none());
    }
}
