//! Display names: one holder each, and a rest after every change.
use luft_listen_together::{
    server_now_ms,
    social::{NAME_CHANGE_PAUSE_MS, NameCheck, SocialProfileInput},
};
use sqlx::SqliteConnection;

use super::{ApiResult, Store};

pub(super) async fn taken(conn: &mut SqliteConnection, name: &str, me: &str) -> ApiResult<bool> {
    let holders: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM profiles WHERE search_name = ? AND id != ?")
        .bind(name.to_lowercase()).bind(me).fetch_one(conn).await?;
    Ok(holders > 0)
}

impl Store {
    pub(super) async fn check_name(&self, name: &str, me: &str) -> ApiResult<NameCheck> {
        let mut input = SocialProfileInput { display_name: name.into(), avatar_uri: None };
        let reason = if !input.validate() {
            Some("invalidProfile")
        } else if taken(&mut *self.pool.acquire().await?, &input.display_name, me).await? {
            Some("nameTaken")
        } else {
            None
        };
        Ok(NameCheck { available: Some(reason.is_none()), reason: reason.map(Into::into) })
    }
}

pub(super) enum Rename {
    Same,
    New,
    // kein fehler: alte apps schicken den namen sonst endlos wieder
    Refused(&'static str),
}

pub(super) async fn check_change(conn: &mut SqliteConnection, me: &str, name: &str) -> ApiResult<Rename> {
    let (current, changed_at): (String, Option<i64>) =
        sqlx::query_as("SELECT search_name, name_changed_at FROM profiles WHERE id = ?").bind(me).fetch_one(&mut *conn).await?;
    if current == name.to_lowercase() {
        return Ok(Rename::Same);
    }
    if changed_at.is_some_and(|at| at + NAME_CHANGE_PAUSE_MS > server_now_ms()) {
        return Ok(Rename::Refused("nameLocked"));
    }
    if taken(conn, name, me).await? {
        return Ok(Rename::Refused("nameTaken"));
    }
    Ok(Rename::New)
}

pub(super) fn change_at(changed_at: Option<i64>) -> Option<i64> {
    changed_at.map(|at| at + NAME_CHANGE_PAUSE_MS).filter(|at| *at > server_now_ms())
}
