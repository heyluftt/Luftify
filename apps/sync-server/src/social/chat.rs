use super::{ApiError, ApiResult, SharedState, Store, profiles, relations};
use axum::{
    Json,
    extract::{Path, Query, State},
    http::HeaderMap,
};
use axum::{
    extract::Request,
    http::{HeaderValue, header},
    middleware::Next,
    response::Response,
};
use luft_listen_together::{
    chat::{
        CHAT_PAGE_SIZE, CHAT_QUOTE_CHARS, ChatConversation, ChatMessage, ChatPage, ChatQuote, ChatReaction, ChatRead, ChatSend,
        MAX_CHAT_CHARS,
    },
    server_now_ms,
};
use serde::Deserialize;
use sqlx::{Row, SqliteConnection, sqlite::SqliteRow};
use uuid::Uuid;

pub(super) async fn private_response(request: Request, next: Next) -> Response {
    let mut response = next.run(request).await;
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

#[derive(Default, Deserialize)]
pub(super) struct Cursor {
    pub before: Option<i64>,
    pub after: Option<i64>,
    #[serde(default)]
    pub since: Option<i64>,
}

pub(super) const TYPING_MS: i64 = 6_000;
const CHANGES_PER_PAGE: i64 = 100;

pub(super) async fn inbox(
    State(state): State<SharedState>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<ChatConversation>>> {
    let me = state.store.authenticate(&headers).await?;
    Ok(Json(state.store.chat_inbox(&me).await?))
}

pub(super) async fn messages(
    State(state): State<SharedState>,
    headers: HeaderMap,
    Path(peer): Path<String>,
    Query(cursor): Query<Cursor>,
) -> ApiResult<Json<ChatPage>> {
    let me = state.store.authenticate(&headers).await?;
    Ok(Json(state.store.chat_page(&me, &peer, cursor).await?))
}

pub(super) async fn send(
    State(state): State<SharedState>,
    headers: HeaderMap,
    Path(peer): Path<String>,
    Json(input): Json<ChatSend>,
) -> ApiResult<Json<ChatMessage>> {
    let me = state.store.authenticate(&headers).await?;
    let sent = state.store.chat_send(&me, &peer, input).await?;
    // The friend's devices and this profile's other devices show it at once.
    state.remote.chat_changed(&peer, &me).await;
    state.remote.chat_changed(&me, &peer).await;
    Ok(Json(sent))
}

pub(super) async fn read(
    State(state): State<SharedState>,
    headers: HeaderMap,
    Path(peer): Path<String>,
    Json(input): Json<ChatRead>,
) -> ApiResult<Json<ChatRead>> {
    let me = state.store.authenticate(&headers).await?;
    let read = state.store.chat_read(&me, &peer, input.through).await?;
    // The friend sees "seen", this profile's other devices drop the unread mark.
    state.remote.chat_changed(&peer, &me).await;
    state.remote.chat_changed(&me, &peer).await;
    Ok(Json(read))
}

pub(super) async fn access(conn: &mut SqliteConnection, me: &str, peer: &str) -> ApiResult<()> {
    if me == peer || Uuid::parse_str(peer).is_err() {
        return Err(ApiError::bad("invalidMessage"));
    }
    if relations::blocked(conn, me, peer).await? {
        return Err(ApiError::denied("blocked"));
    }
    if !relations::friends(conn, me, peer).await? {
        return Err(ApiError::denied("notFriends"));
    }
    let suspended: i64 = sqlx::query_scalar("SELECT suspended FROM profiles WHERE id=?")
        .bind(peer)
        .fetch_one(conn)
        .await?;
    if suspended != 0 {
        return Err(ApiError::denied("suspended"));
    }
    Ok(())
}

fn plain(row: &SqliteRow) -> ChatMessage {
    ChatMessage {
        id: row.get("id"),
        client_id: row.get("client_id"),
        sender_id: row.get("sender"),
        body: row.get("body"),
        created_at_ms: row.get("created_at"),
        reply_to: None,
        edited_at_ms: row.get("edited_at"),
        deleted: row.get::<Option<i64>, _>("deleted_at").is_some(),
        reactions: Vec::new(),
    }
}

fn preview(row: &SqliteRow, prefix: &str) -> Option<ChatMessage> {
    let column = |name: &str| format!("{prefix}_{name}");
    row.get::<Option<i64>, _>(column("id").as_str()).map(|id| ChatMessage {
        id,
        client_id: row.get(column("client").as_str()),
        sender_id: row.get(column("sender").as_str()),
        body: row.get(column("body").as_str()),
        created_at_ms: row.get(column("time").as_str()),
        reply_to: None,
        edited_at_ms: None,
        deleted: false,
        reactions: Vec::new(),
    })
}

fn id_list(ids: impl Iterator<Item = i64>) -> String {
    ids.map(|id| id.to_string()).collect::<Vec<_>>().join(",")
}

/// zeilen aus `chat_messages` samt reaktionen und zitat
pub(super) async fn hydrate(conn: &mut SqliteConnection, rows: &[SqliteRow]) -> Result<Vec<ChatMessage>, sqlx::Error> {
    let mut messages: Vec<ChatMessage> = rows.iter().map(plain).collect();
    if messages.is_empty() {
        return Ok(messages);
    }
    let reactions = sqlx::query(&format!(
        "SELECT message_id, profile_id, emoji FROM chat_reactions WHERE message_id IN ({}) ORDER BY created_at, profile_id",
        id_list(messages.iter().map(|message| message.id))
    ))
    .fetch_all(&mut *conn)
    .await?;
    let quoted: Vec<Option<i64>> = rows.iter().map(|row| row.get("reply_to")).collect();
    let quotes = if quoted.iter().any(Option::is_some) {
        sqlx::query(&format!(
            "SELECT id, sender, body FROM chat_messages WHERE id IN ({})",
            id_list(quoted.iter().flatten().copied())
        ))
        .fetch_all(&mut *conn)
        .await?
    } else {
        Vec::new()
    };
    for (message, quoted) in messages.iter_mut().zip(quoted) {
        message.reactions = reactions
            .iter()
            .filter(|row| row.get::<i64, _>("message_id") == message.id)
            .map(|row| ChatReaction { profile_id: row.get("profile_id"), emoji: row.get("emoji") })
            .collect();
        message.reply_to = quoted.and_then(|id| quotes.iter().find(|row| row.get::<i64, _>("id") == id)).map(|row| ChatQuote {
            id: row.get("id"),
            sender_id: row.get("sender"),
            body: row.get::<String, _>("body").chars().take(CHAT_QUOTE_CHARS).collect(),
        });
    }
    Ok(messages)
}

pub(super) fn clean_body(body: &str) -> ApiResult<String> {
    let body = body.replace("\r\n", "\n").trim().to_owned();
    if body.is_empty() || body.chars().count() > MAX_CHAT_CHARS || body.chars().any(|c| c.is_control() && c != '\n' && c != '\t') {
        return Err(ApiError::bad("invalidMessage"));
    }
    Ok(body)
}

impl Store {
    pub(super) async fn chat_inbox(&self, me: &str) -> ApiResult<Vec<ChatConversation>> {
        let _guard = self.mutations.lock().await;
        let rows = sqlx::query("SELECT p.*, m.id AS message_id,m.client_id AS message_client,m.sender AS message_sender,m.body AS message_body,m.created_at AS message_time,i.id AS incoming_id,i.client_id AS incoming_client,i.sender AS incoming_sender,i.body AS incoming_body,i.created_at AS incoming_time,(SELECT COUNT(*) FROM chat_messages c WHERE c.a=f.a AND c.b=f.b AND c.recipient=? AND c.deleted_at IS NULL AND c.id>COALESCE(r.last_id,0)) AS unread,COALESCE(pr.last_id,0) AS peer_read FROM friendships f JOIN profiles p ON p.id=CASE WHEN f.a=? THEN f.b ELSE f.a END LEFT JOIN chat_messages m ON m.id=(SELECT id FROM chat_messages WHERE a=f.a AND b=f.b AND deleted_at IS NULL ORDER BY id DESC LIMIT 1) LEFT JOIN chat_messages i ON i.id=(SELECT id FROM chat_messages WHERE a=f.a AND b=f.b AND recipient=? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1) LEFT JOIN chat_reads r ON r.profile_id=? AND r.peer_id=p.id LEFT JOIN chat_reads pr ON pr.profile_id=p.id AND pr.peer_id=? WHERE (f.a=? OR f.b=?) AND p.suspended=0 AND NOT EXISTS(SELECT 1 FROM blocks WHERE (blocker=? AND blocked=p.id) OR (blocker=p.id AND blocked=?)) ORDER BY COALESCE(m.id,0) DESC,p.display_name COLLATE NOCASE")
            .bind(me).bind(me).bind(me).bind(me).bind(me).bind(me).bind(me).bind(me).bind(me).fetch_all(&self.pool).await?;
        let now = server_now_ms();
        let typing = self.typing.lock().await;
        Ok(rows
            .iter()
            .map(|row| {
                let profile = profiles::profile(row);
                let writes = typing.get(&(profile.id.clone(), me.to_owned())).is_some_and(|at| now - at < TYPING_MS);
                ChatConversation {
                    last_message: preview(row, "message"),
                    last_incoming: preview(row, "incoming"),
                    unread: row.get::<i64, _>("unread").clamp(0, u32::MAX as i64) as u32,
                    peer_read: row.get("peer_read"),
                    typing: writes,
                    profile,
                }
            })
            .collect())
    }

    pub(super) async fn chat_page(
        &self,
        me: &str,
        peer: &str,
        cursor: Cursor,
    ) -> ApiResult<ChatPage> {
        if (cursor.before.is_some() && cursor.after.is_some())
            || cursor.before.into_iter().chain(cursor.after).chain(cursor.since).any(|n| n < 0)
        {
            return Err(ApiError::bad("invalidMessage"));
        }
        let _guard = self.mutations.lock().await;
        let mut conn = self.pool.acquire().await?;
        access(&mut conn, me, peer).await?;
        let (a, b) = relations::pair(me, peer);
        let query = if cursor.after.is_some() {
            "SELECT * FROM chat_messages WHERE a=? AND b=? AND id>? AND deleted_at IS NULL ORDER BY id ASC LIMIT ?"
        } else {
            "SELECT * FROM chat_messages WHERE a=? AND b=? AND id<? AND deleted_at IS NULL ORDER BY id DESC LIMIT ?"
        };
        let mut rows = sqlx::query(query)
            .bind(&a)
            .bind(&b)
            .bind(cursor.after.or(cursor.before).unwrap_or(i64::MAX))
            .bind((CHAT_PAGE_SIZE + 1) as i64)
            .fetch_all(&mut *conn)
            .await?;
        let has_more = rows.len() > CHAT_PAGE_SIZE;
        rows.truncate(CHAT_PAGE_SIZE);
        if cursor.after.is_none() {
            rows.reverse();
        }
        let mut rev: i64 = sqlx::query_scalar("SELECT COALESCE(MAX(rev),0) FROM chat_messages WHERE a=? AND b=?")
            .bind(&a)
            .bind(&b)
            .fetch_one(&mut *conn)
            .await?;
        let mut changed = Vec::new();
        if let Some(since) = cursor.since.filter(|since| *since < rev) {
            let rows = sqlx::query("SELECT * FROM chat_messages WHERE a=? AND b=? AND rev>? ORDER BY rev ASC LIMIT ?")
                .bind(&a)
                .bind(&b)
                .bind(since)
                .bind(CHANGES_PER_PAGE)
                .fetch_all(&mut *conn)
                .await?;
            if rows.len() as i64 == CHANGES_PER_PAGE {
                rev = rows.last().map_or(rev, |row| row.get("rev"));
            }
            changed = hydrate(&mut conn, &rows).await?;
            for message in changed.iter_mut().filter(|message| message.deleted) {
                message.body.clear();
            }
        }
        Ok(ChatPage {
            messages: hydrate(&mut conn, &rows).await?,
            has_more,
            changed,
            rev,
        })
    }

    pub(super) async fn chat_send(
        &self,
        me: &str,
        peer: &str,
        mut input: ChatSend,
    ) -> ApiResult<ChatMessage> {
        input.client_id = Uuid::parse_str(&input.client_id)
            .map_err(|_| ApiError::bad("invalidMessage"))?
            .to_string();
        let body = clean_body(&input.body)?;
        let _guard = self.mutations.lock().await;
        let mut conn = self.pool.acquire().await?;
        access(&mut conn, me, peer).await?;
        // Retry before the budget check: an acknowledged message costs nothing twice.
        if let Some(row) = sqlx::query("SELECT * FROM chat_messages WHERE sender=? AND client_id=?")
            .bind(me)
            .bind(&input.client_id)
            .fetch_optional(&mut *conn)
            .await?
        {
            if row.get::<String, _>("recipient") != peer || row.get::<String, _>("body") != body {
                return Err(ApiError::bad("invalidMessage"));
            }
            return Ok(hydrate(&mut conn, &[row]).await?.remove(0));
        }
        let now = server_now_ms();
        let recent: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM chat_messages WHERE sender=? AND created_at>?",
        )
        .bind(me)
        .bind(now - 60_000)
        .fetch_one(&mut *conn)
        .await?;
        let daily: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM chat_messages WHERE sender=? AND created_at>?",
        )
        .bind(me)
        .bind(now - 86_400_000)
        .fetch_one(&mut *conn)
        .await?;
        if recent >= 30 || daily >= 2000 {
            return Err(ApiError::limited());
        }
        let (a, b) = relations::pair(me, peer);
        // nur auf nachrichten aus diesem chat, die es noch gibt
        let reply_to: Option<i64> = match input.reply_to {
            Some(id) => sqlx::query_scalar("SELECT id FROM chat_messages WHERE id=? AND a=? AND b=? AND deleted_at IS NULL")
                .bind(id).bind(&a).bind(&b).fetch_optional(&mut *conn).await?,
            None => None,
        };
        let row = sqlx::query("INSERT INTO chat_messages(sender,recipient,a,b,client_id,body,created_at,reply_to) VALUES(?,?,?,?,?,?,?,?) RETURNING *")
            .bind(me).bind(peer).bind(a).bind(b).bind(&input.client_id).bind(body).bind(now).bind(reply_to).fetch_one(&mut *conn).await?;
        self.typing.lock().await.remove(&(me.to_owned(), peer.to_owned()));
        Ok(hydrate(&mut conn, &[row]).await?.remove(0))
    }

    pub(super) async fn chat_read(
        &self,
        me: &str,
        peer: &str,
        through: i64,
    ) -> ApiResult<ChatRead> {
        if through <= 0 {
            return Err(ApiError::bad("invalidMessage"));
        }
        let _guard = self.mutations.lock().await;
        let mut conn = self.pool.acquire().await?;
        access(&mut conn, me, peer).await?;
        let (a, b) = relations::pair(me, peer);
        // A cursor from another conversation must never acknowledge unseen messages here.
        let valid: Option<i64> =
            sqlx::query_scalar("SELECT id FROM chat_messages WHERE id=? AND a=? AND b=?")
                .bind(through)
                .bind(a)
                .bind(b)
                .fetch_optional(&mut *conn)
                .await?;
        if valid.is_none() {
            return Err(ApiError::bad("invalidMessage"));
        }
        sqlx::query("INSERT INTO chat_reads(profile_id,peer_id,last_id) VALUES(?,?,?) ON CONFLICT(profile_id,peer_id) DO UPDATE SET last_id=MAX(last_id,excluded.last_id)").bind(me).bind(peer).bind(through).execute(&mut *conn).await?;
        let through =
            sqlx::query_scalar("SELECT last_id FROM chat_reads WHERE profile_id=? AND peer_id=?")
                .bind(me)
                .bind(peer)
                .fetch_one(&mut *conn)
                .await?;
        Ok(ChatRead { through })
    }
}
