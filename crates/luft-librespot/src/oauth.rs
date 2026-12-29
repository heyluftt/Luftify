//! Explicit Spotify consent with PKCE and a bounded, state-checked loopback callback.
mod attempt;
mod callback_http;
pub(crate) mod failure;
mod offline;
mod page;
pub(crate) use attempt::{LoginAttempt, LoginControl};
pub(crate) use page::Language;

use oauth2::{
    AuthUrl, AuthorizationCode, ClientId, CsrfToken, ErrorResponse, HttpClientError,
    PkceCodeChallenge, RedirectUrl, RequestTokenError, Scope, TokenResponse, TokenUrl, basic::BasicClient,
};
use std::time::Duration;
use tokio::net::TcpListener;
use tracing::warn;

const ACCOUNTS_HOST: &str = "accounts.spotify.com";
const BROWSER_TIMEOUT: Duration = Duration::from_secs(180);

pub(crate) async fn request(
    client_id: &str,
    redirect: &str,
    scopes: &[&str],
    language: Option<Language>,
    attempt: &LoginAttempt<'_>,
    on_answer: impl Fn(),
) -> Result<String, &'static str> {
    let redirect_url = reqwest::Url::parse(redirect).map_err(|_| failure::GENERIC)?;
    let port = redirect_url.port().ok_or(failure::GENERIC)?;
    let listener = TcpListener::bind(("127.0.0.1", port))
        .await
        .map_err(|error| {
            warn!(%error, port, "login port unavailable");
            failure::PORT_BUSY
        })?;
    if offline::is_offline(ACCOUNTS_HOST, 443).await {
        return Err(failure::OFFLINE);
    }
    let client = BasicClient::new(ClientId::new(client_id.into()))
        .set_auth_uri(
            AuthUrl::new("https://accounts.spotify.com/authorize".into())
                .map_err(|_| failure::GENERIC)?,
        )
        .set_token_uri(
            TokenUrl::new("https://accounts.spotify.com/api/token".into())
                .map_err(|_| failure::GENERIC)?,
        )
        .set_redirect_uri(RedirectUrl::new(redirect.into()).map_err(|_| failure::GENERIC)?);
    let (challenge, verifier) = PkceCodeChallenge::new_random_sha256();
    let (url, state) = client
        .authorize_url(CsrfToken::new_random)
        .add_scopes(scopes.iter().map(|scope| Scope::new((*scope).into())))
        .set_pkce_challenge(challenge)
        .add_extra_param("show_dialog", "true")
        .url();
    attempt.waiting_at(url.as_str());
    tokio::spawn(open_browser(url.into()));
    let answer = tokio::time::timeout(
        BROWSER_TIMEOUT,
        callback_http::receive(&listener, redirect_url.path(), state.secret(), language),
    )
    .await
    .map_err(|_| failure::TIMEOUT)?;
    drop(listener);
    attempt.answered();
    on_answer();
    let code = answer?;
    let http = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|_| failure::GENERIC)?;
    let token = client
        .exchange_code(AuthorizationCode::new(code))
        .set_pkce_verifier(verifier)
        .request_async(&http)
        .await;
    match token {
        Ok(token) => Ok(token.access_token().secret().clone()),
        Err(error) => Err(exchange_failure(error).await),
    }
}

async fn exchange_failure<T: ErrorResponse + 'static>(
    error: RequestTokenError<HttpClientError<reqwest::Error>, T>,
) -> &'static str {
    warn!(%error, "login token exchange failed");
    match error {
        RequestTokenError::ServerResponse(_) => failure::REJECTED,
        RequestTokenError::Request(HttpClientError::Reqwest(error)) if error.is_connect() => {
            if offline::is_offline(ACCOUNTS_HOST, 443).await {
                failure::OFFLINE
            } else {
                failure::CONNECT
            }
        }
        _ => failure::EXCHANGE,
    }
}

/// dont log the url
pub(crate) async fn open_browser(url: String) -> bool {
    let opened = tokio::task::spawn_blocking(move || {
        open::that(&url).is_ok()
            || std::process::Command::new("rundll32")
                .args(["url.dll,FileProtocolHandler", &url])
                .spawn()
                .is_ok()
    })
    .await
    .unwrap_or(false);
    if !opened {
        warn!("browser did not open for the login");
    }
    opened
}

// Invalid/unrelated requests do not consume the login. Explicit denial does.
fn callback(target: &str, path: &str, expected_state: &str) -> Option<Result<String, &'static str>> {
    if !target.starts_with('/') || target.starts_with("//") {
        return None;
    }
    let url = reqwest::Url::parse(&format!("http://127.0.0.1{target}")).ok()?;
    if url.path() != path {
        return None;
    }
    let states: Vec<_> = url
        .query_pairs()
        .filter(|(key, _)| key == "state")
        .collect();
    if states.len() != 1 || states[0].1 != expected_state {
        return None;
    }
    if let Some((_, error)) = url.query_pairs().find(|(key, _)| key == "error") {
        return Some(Err(if error == "access_denied" {
            failure::CANCELLED
        } else {
            failure::REJECTED
        }));
    }
    let codes: Vec<_> = url.query_pairs().filter(|(key, _)| key == "code").collect();
    if codes.len() != 1 || codes[0].1.is_empty() {
        return None;
    }
    Some(Ok(codes[0].1.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn callback_requires_matching_state_path_and_one_code() {
        assert_eq!(
            callback("/login?state=s&code=c", "/login", "s"),
            Some(Ok("c".into()))
        );
        assert!(callback("/login?state=wrong&code=c", "/login", "s").is_none());
        assert!(callback("/other?state=s&code=c", "/login", "s").is_none());
        assert!(callback("/login?state=s&code=a&code=b", "/login", "s").is_none());
        assert_eq!(
            callback("/login?state=s&error=access_denied", "/login", "s"),
            Some(Err(failure::CANCELLED))
        );
        assert_eq!(
            callback("/login?state=s&error=server_error", "/login", "s"),
            Some(Err(failure::REJECTED))
        );
    }
}
