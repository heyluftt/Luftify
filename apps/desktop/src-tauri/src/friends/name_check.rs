//! only a hint while typing, register decides
use luft_listen_together::{SocialProfileInput, social::NameCheck};
use reqwest::Method;
use std::time::Duration;
use zeroize::Zeroizing;

use super::{http, service::FriendsService};

impl FriendsService {
    pub async fn check_name(&self, name: String) -> NameCheck {
        let mut input = SocialProfileInput { display_name: name, avatar_uri: None };
        if !input.validate() {
            return NameCheck { available: Some(false), reason: Some("friends.error.invalidProfile".into()) };
        }
        tokio::time::timeout(Duration::from_secs(3), self.ask_name(&input.display_name))
            .await
            .ok()
            .flatten()
            .unwrap_or_default()
    }

    async fn ask_name(&self, name: &str) -> Option<NameCheck> {
        let (endpoint, token) = {
            let session = self.runtime.session.lock().await;
            let token = session.credential.as_ref().map(|credential| Zeroizing::new(credential.token.clone()));
            (session.endpoint.clone()?, token)
        };
        let token = token.as_ref().map(|token| token.as_str());
        let answer: Result<NameCheck, String> =
            http::request(&self.runtime.client, &endpoint, Method::GET, "name", token, None::<&()>, Some(name)).await;
        let mut answer = answer.ok()?;
        answer.reason = answer.reason.map(|code| format!("friends.error.{code}"));
        Some(answer)
    }
}
