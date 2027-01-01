use luft_core::SpotifyProvider;
use luft_infrastructure::DatabaseHandle;
use luft_listen_together::SocialSnapshot;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::{
    sync::Arc,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter};
use tokio::sync::{Mutex, watch};
use url::Url;

use crate::listen_together::ListenTogetherService;

use super::{
    credentials::{Credential, CredentialStore},
    endpoint::social_endpoint,
    http,
};

/// a sleeping server needs a few seconds for its first answer
const WAKE_TIME: Duration = Duration::from_secs(20);

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FriendsStatus {
    pub server_url: String,
    pub connection: String,
    pub snapshot: Option<SocialSnapshot>,
    pub error: Option<String>,
    /// Listening along with a friend (listen_along.rs).
    #[serde(default)]
    pub listen_along: Option<super::listen_along::ListenAlongStatus>,
}

/// What the last presence said, to send the next one early when it changes.
#[derive(Clone)]
pub(super) struct PresenceMemo {
    pub uri: Option<String>,
    pub titled: bool,
    pub is_playing: bool,
    pub position_ms: u64,
    pub at: std::time::Instant,
}

pub(super) struct Session {
    pub server_url: String,
    pub endpoint: Option<Url>,
    pub credential: Option<Credential>,
    pub snapshot: Option<SocialSnapshot>,
    pub credential_error: Option<String>,
    pub since: Instant,
}

pub(super) struct Runtime {
    pub app: AppHandle,
    pub provider: Arc<dyn SpotifyProvider>,
    pub room: ListenTogetherService,
    pub database: DatabaseHandle,
    pub store: CredentialStore,
    pub client: Client,
    pub session: Mutex<Session>,
    pub status: watch::Sender<FriendsStatus>,
    pub loaded: watch::Sender<bool>,
    pub stop: watch::Sender<bool>,
    pub listen_along: Mutex<Option<tauri::async_runtime::JoinHandle<()>>>,
    pub along_control: Mutex<()>,
    pub presence_memo: std::sync::Mutex<Option<PresenceMemo>>,
    /// The open remote-control connection (remote.rs).
    pub remote: Mutex<Option<tokio::sync::mpsc::UnboundedSender<luft_listen_together::remote::RemoteClientMessage>>>,
}

#[derive(Clone)]
pub struct FriendsService {
    pub(super) runtime: Arc<Runtime>,
}

impl FriendsService {
    pub fn start(
        app: AppHandle,
        provider: Arc<dyn SpotifyProvider>,
        room: ListenTogetherService,
        database: DatabaseHandle,
        data: &std::path::Path,
        server_url: String,
    ) -> Result<Self, String> {
        let (status, _) = watch::channel(FriendsStatus {
            server_url: server_url.clone(),
            connection: "connecting".into(),
            snapshot: None,
            error: None,
            listen_along: None,
        });
        let (stop, stop_rx) = watch::channel(false);
        let service = Self {
            runtime: Arc::new(Runtime {
                app,
                provider,
                room,
                database,
                store: CredentialStore::new(data),
                client: http::client()?,
                status,
                loaded: watch::channel(false).0,
                stop,
                listen_along: Mutex::new(None),
                along_control: Mutex::new(()),
                presence_memo: std::sync::Mutex::new(None),
                remote: Mutex::new(None),
                session: Mutex::new(Session {
                    server_url: server_url.clone(),
                    endpoint: None,
                    credential: None,
                    snapshot: None,
                    credential_error: None,
                    since: Instant::now(),
                }),
            }),
        };
        service.start_remote(stop_rx.clone());
        let background = service.clone();
        tauri::async_runtime::spawn(async move {
            background.run(server_url, stop_rx).await;
        });
        Ok(service)
    }

    pub fn status(&self) -> FriendsStatus {
        self.runtime.status.borrow().clone()
    }

    /// waits for the stored key after start, else a profile looks missing
    pub async fn loaded_status(&self) -> FriendsStatus {
        let mut loaded = self.runtime.loaded.subscribe();
        let _ = tokio::time::timeout(Duration::from_secs(5), loaded.wait_for(|done| *done)).await;
        self.status()
    }

    /// rooms live on the same server
    pub async fn wake_server(&self) -> Result<(), String> {
        if self.status().connection == "online" {
            return Ok(());
        }
        let endpoint = self.runtime.session.lock().await.endpoint.clone();
        match http::probe(&self.runtime.client, &endpoint.ok_or("friends.error.invalidUrl")?).await {
            Err(error) if error == "friends.error.unreachable" => Err(error),
            _ => Ok(()),
        }
    }

    pub async fn refresh_now(&self) -> FriendsStatus {
        let mut session = self.runtime.session.lock().await;
        if !session
            .credential
            .as_ref()
            .is_some_and(|credential| credential.profile_id.is_some())
            || session.credential_error.is_some()
        {
            return self.status();
        }
        if let Err(error) = self.refresh(&mut session).await {
            self.publish(&session, false, Some(error));
        }
        self.status()
    }

    /// A new room shows this profile's roles with the next heartbeat; this
    /// sends it right away instead of up to 12 s later.
    pub fn announce_room(&self) {
        let service = self.clone();
        tauri::async_runtime::spawn(async move {
            service.refresh_now().await;
        });
    }

    pub async fn set_server_url(&self, server_url: String) {
        {
            let session = self.runtime.session.lock().await;
            if session.server_url == server_url && session.endpoint.is_some() { return; }
        }
        self.stop_listen_along(None).await;
        let mut session = self.runtime.session.lock().await;
        if session.server_url == server_url && session.endpoint.is_some() {
            return;
        }
        let _ = tokio::time::timeout(Duration::from_secs(2), self.offline(&session)).await;
        session.server_url = server_url.clone();
        session.snapshot = None;
        session.credential = None;
        session.credential_error = None;
        session.endpoint = None;
        session.since = Instant::now();
        match social_endpoint(&server_url) {
            Ok(endpoint) => {
                match self.runtime.store.load(endpoint.as_str()).await {
                    Ok(credential) => session.credential = credential,
                    Err(error) => session.credential_error = Some(error),
                }
                session.endpoint = Some(endpoint);
            }
            Err(error) => session.credential_error = Some(error),
        }
        self.publish(&session, false, session.credential_error.clone());
        self.runtime.loaded.send_replace(true);
    }

    pub async fn shutdown(&self) {
        self.runtime.stop.send_replace(true);
        self.stop_listen_along(None).await;
        let _ = tokio::time::timeout(Duration::from_secs(2), async {
            let session = self.runtime.session.lock().await;
            self.offline(&session).await
        })
        .await;
    }

    pub(super) fn publish(&self, session: &Session, online: bool, error: Option<String>) {
        let mut snapshot = session.snapshot.clone();
        if !online {
            if let Some(snapshot) = &mut snapshot {
                for friend in &mut snapshot.friends {
                    friend.presence = Default::default();
                }
            }
        }
        let connection = connection(online, session, error.as_deref());
        let mut status = FriendsStatus {
            server_url: session.server_url.clone(),
            connection: connection.into(),
            snapshot,
            error: error.filter(|_| connection != "connecting"),
            listen_along: self.runtime.status.borrow().listen_along.clone(),
        };
        // The follower updates independently of the heartbeat. Preserve its
        // current state atomically instead of restoring an earlier snapshot.
        let changed = self.runtime.status.send_if_modified(|current| {
            status.listen_along = current.listen_along.clone();
            if *current == status { return false; }
            *current = status.clone();
            true
        });
        if changed { let _ = self.runtime.app.emit("friends://status", self.status()); }
    }
}

fn connection(online: bool, session: &Session, error: Option<&str>) -> &'static str {
    let profile = session
        .credential
        .as_ref()
        .is_some_and(|credential| credential.profile_id.is_some());
    if online {
        "online"
    } else if session.credential_error.is_some() {
        "offline"
    } else if !profile {
        "inactive"
    } else if session.snapshot.is_none()
        && error.is_none_or(|error| error == "friends.error.unreachable")
        && session.since.elapsed() < WAKE_TIME
    {
        "connecting"
    } else {
        "offline"
    }
}

pub(super) fn authenticated(session: &Session) -> Result<(&Url, &Credential), String> {
    if let Some(error) = &session.credential_error {
        return Err(error.clone());
    }
    Ok((
        session
            .endpoint
            .as_ref()
            .ok_or("friends.error.invalidUrl")?,
        session
            .credential
            .as_ref()
            .ok_or("friends.error.inactive")?,
    ))
}

pub(super) fn is_connection_error(error: &str) -> bool {
    matches!(
        error,
        "friends.error.unreachable"
            | "friends.error.protocol"
            | "friends.error.unauthorized"
            | "friends.error.serverUpdateRequired"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn session(profile_id: Option<&str>) -> Session {
        Session {
            server_url: String::new(),
            endpoint: None,
            credential: Some(Credential {
                endpoint: String::new(),
                profile_id: profile_id.map(Into::into),
                token: "a".repeat(64),
                recovery: None,
            }),
            snapshot: None,
            credential_error: None,
            since: Instant::now(),
        }
    }

    #[test]
    fn a_key_without_a_profile_stays_inactive() {
        let mut session = session(None);
        assert_eq!(connection(false, &session, None), "inactive");
        session.credential_error = Some("friends.error.credentialsUnavailable".into());
        assert_eq!(connection(false, &session, None), "offline");
    }

    #[test]
    fn a_sleeping_server_gets_time_before_it_counts_as_offline() {
        let mut session = session(Some("one"));
        let silent = Some("friends.error.unreachable");
        assert_eq!(connection(false, &session, None), "connecting");
        assert_eq!(connection(false, &session, silent), "connecting");
        assert_eq!(connection(false, &session, Some("friends.error.unauthorized")), "offline");
        assert_eq!(connection(true, &session, None), "online");
        session.since = Instant::now().checked_sub(WAKE_TIME).unwrap();
        assert_eq!(connection(false, &session, silent), "offline");
    }
}
