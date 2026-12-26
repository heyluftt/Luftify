//! bearbeiten, löschen, reagieren, tippen
use super::{
    ApiError, ApiResult, SharedState, Store,
    chat::{TYPING_MS, access, clean_body, hydrate},
    relations,
};
use axum::{
    Json,
    extract::{Path, State},
    http::HeaderMap,
};
use luft_listen_together::{
    chat::{ChatEdit, ChatMessage, ChatReact, MAX_REACTION_CHARS},
    server_now_ms,
};
use sqlx::{Row, SqliteConnection, sqlite::SqliteRow};

async fn announce(state: &SharedState, me: &str, peer: &str) {
    state.remote.chat_changed(peer, me).await;
    state.remote.chat_changed(me, peer).await;
}

pub(super) async fn edit(
    State(state): State<SharedState>,
    headers: HeaderMap,
    Path((peer, id)): Path<(String, i64)>,
    Json(input): Json<ChatEdit>,
) -> ApiResult<Json<ChatMessage>> {
    let me = state.store.authenticate(&headers).await?;
    let message = state.store.chat_edit(&me, &peer, id, &input.body).await?;
    announce(&state, &me, &peer).await;
    Ok(Json(message))
}

pub(super) async fn remove(State(state): State<SharedState>, headers: HeaderMap, Path((peer, id)): Path<(String, i64)>) -> ApiResult<Json<()>> {
    let me = state.store.authenticate(&headers).await?;
    state.store.chat_delete(&me, &peer, id).await?;
    announce(&state, &me, &peer).await;
    Ok(Json(()))
}

pub(super) async fn react(
    State(state): State<SharedState>,
    headers: HeaderMap,
    Path((peer, id)): Path<(String, i64)>,
    Json(input): Json<ChatReact>,
) -> ApiResult<Json<ChatMessage>> {
    let me = state.store.authenticate(&headers).await?;
    let message = state.store.chat_react(&me, &peer, id, input.emoji.as_deref()).await?;
    announce(&state, &me, &peer).await;
    Ok(Json(message))
}

pub(super) async fn typing(State(state): State<SharedState>, headers: HeaderMap, Path(peer): Path<String>) -> ApiResult<Json<()>> {
    let me = state.store.authenticate(&headers).await?;
    if state.store.chat_typing(&me, &peer).await? {
        state.remote.chat_changed(&peer, &me).await;
    }
    Ok(Json(()))
}

async fn find(conn: &mut SqliteConnection, me: &str, peer: &str, id: i64) -> ApiResult<SqliteRow> {
    let (a, b) = relations::pair(me, peer);
    sqlx::query("SELECT * FROM chat_messages WHERE id=? AND a=? AND b=? AND deleted_at IS NULL")
        .bind(id)
        .bind(a)
        .bind(b)
        .fetch_optional(conn)
        .await?
        .ok_or_else(|| ApiError::bad("invalidMessage"))
}

async fn touch(conn: &mut SqliteConnection, id: i64) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE chat_messages SET rev=(SELECT COALESCE(MAX(rev),0)+1 FROM chat_messages) WHERE id=?")
        .bind(id)
        .execute(conn)
        .await?;
    Ok(())
}

async fn reload(conn: &mut SqliteConnection, id: i64) -> ApiResult<ChatMessage> {
    let row = sqlx::query("SELECT * FROM chat_messages WHERE id=?").bind(id).fetch_one(&mut *conn).await?;
    Ok(hydrate(conn, &[row]).await?.remove(0))
}

impl Store {
    pub(super) async fn chat_edit(&self, me: &str, peer: &str, id: i64, body: &str) -> ApiResult<ChatMessage> {
        let body = clean_body(body)?;
        let _guard = self.mutations.lock().await;
        let mut conn = self.pool.acquire().await?;
        access(&mut conn, me, peer).await?;
        let row = find(&mut conn, me, peer, id).await?;
        if row.get::<String, _>("sender") != me {
            return Err(ApiError::denied("notYours"));
        }
        if row.get::<String, _>("body") != body {
            sqlx::query("UPDATE chat_messages SET body=?, edited_at=? WHERE id=?")
                .bind(body)
                .bind(server_now_ms())
                .bind(id)
                .execute(&mut *conn)
                .await?;
            touch(&mut conn, id).await?;
        }
        reload(&mut conn, id).await
    }

    pub(super) async fn chat_delete(&self, me: &str, peer: &str, id: i64) -> ApiResult<()> {
        let _guard = self.mutations.lock().await;
        let mut conn = self.pool.acquire().await?;
        access(&mut conn, me, peer).await?;
        let row = find(&mut conn, me, peer, id).await?;
        if row.get::<String, _>("sender") != me {
            return Err(ApiError::denied("notYours"));
        }
        sqlx::query("DELETE FROM chat_reactions WHERE message_id=?").bind(id).execute(&mut *conn).await?;
        sqlx::query("UPDATE chat_messages SET body='', deleted_at=? WHERE id=?")
            .bind(server_now_ms())
            .bind(id)
            .execute(&mut *conn)
            .await?;
        touch(&mut conn, id).await?;
        Ok(())
    }

    pub(super) async fn chat_react(&self, me: &str, peer: &str, id: i64, emoji: Option<&str>) -> ApiResult<ChatMessage> {
        let emoji = emoji.map(str::trim).filter(|emoji| !emoji.is_empty());
        if emoji.is_some_and(|emoji| emoji.chars().count() > MAX_REACTION_CHARS || emoji.chars().any(|c| c.is_control() || c.is_whitespace() || c.is_ascii())) {
            return Err(ApiError::bad("invalidMessage"));
        }
        let _guard = self.mutations.lock().await;
        let mut conn = self.pool.acquire().await?;
        access(&mut conn, me, peer).await?;
        find(&mut conn, me, peer, id).await?;
        match emoji {
            Some(emoji) => {
                sqlx::query("INSERT INTO chat_reactions(message_id,profile_id,emoji,created_at) VALUES(?,?,?,?) ON CONFLICT(message_id,profile_id) DO UPDATE SET emoji=excluded.emoji")
                    .bind(id).bind(me).bind(emoji).bind(server_now_ms()).execute(&mut *conn).await?;
            }
            None => {
                sqlx::query("DELETE FROM chat_reactions WHERE message_id=? AND profile_id=?").bind(id).bind(me).execute(&mut *conn).await?;
            }
        }
        touch(&mut conn, id).await?;
        reload(&mut conn, id).await
    }

    /// true = jetzt melden, kurz danach nicht nochmal
    pub(super) async fn chat_typing(&self, me: &str, peer: &str) -> ApiResult<bool> {
        let _guard = self.mutations.lock().await;
        let mut conn = self.pool.acquire().await?;
        access(&mut conn, me, peer).await?;
        let now = server_now_ms();
        let mut typing = self.typing.lock().await;
        typing.retain(|_, at| now - *at < TYPING_MS);
        let fresh = typing.insert((me.to_owned(), peer.to_owned()), now).is_none_or(|last| now - last > 2_000);
        Ok(fresh)
    }
}
