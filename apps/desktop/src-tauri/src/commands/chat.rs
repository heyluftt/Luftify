use crate::{error::CommandError, friends::chat::ChatAccount, state::AppState};
use luft_listen_together::chat::{ChatConversation, ChatMessage, ChatPage, ChatRead, ChatSend};
use tauri::State;

#[tauri::command]
pub async fn chat_inbox(
    account: ChatAccount,
    state: State<'_, AppState>,
) -> Result<Vec<ChatConversation>, CommandError> {
    state
        .friends
        .chat_inbox(&account)
        .await
        .map_err(CommandError::internal)
}
#[tauri::command]
pub async fn chat_messages(
    account: ChatAccount,
    peer: String,
    before: Option<i64>,
    after: Option<i64>,
    since: Option<i64>,
    state: State<'_, AppState>,
) -> Result<ChatPage, CommandError> {
    state
        .friends
        .chat_messages(&account, &peer, before, after, since)
        .await
        .map_err(CommandError::internal)
}
#[tauri::command]
pub async fn chat_send(
    account: ChatAccount,
    peer: String,
    input: ChatSend,
    state: State<'_, AppState>,
) -> Result<ChatMessage, CommandError> {
    state
        .friends
        .chat_send(&account, &peer, &input)
        .await
        .map_err(CommandError::internal)
}
#[tauri::command]
pub async fn chat_read(
    account: ChatAccount,
    peer: String,
    through: i64,
    state: State<'_, AppState>,
) -> Result<ChatRead, CommandError> {
    state
        .friends
        .chat_read(&account, &peer, through)
        .await
        .map_err(CommandError::internal)
}
#[tauri::command]
pub async fn chat_edit(account: ChatAccount, peer: String, id: i64, body: String, state: State<'_, AppState>) -> Result<ChatMessage, CommandError> {
    state.friends.chat_edit(&account, &peer, id, body).await.map_err(CommandError::internal)
}
#[tauri::command]
pub async fn chat_delete(account: ChatAccount, peer: String, id: i64, state: State<'_, AppState>) -> Result<(), CommandError> {
    state.friends.chat_delete(&account, &peer, id).await.map_err(CommandError::internal)
}
#[tauri::command]
pub async fn chat_react(account: ChatAccount, peer: String, id: i64, emoji: Option<String>, state: State<'_, AppState>) -> Result<ChatMessage, CommandError> {
    state.friends.chat_react(&account, &peer, id, emoji).await.map_err(CommandError::internal)
}
#[tauri::command]
pub async fn chat_typing(account: ChatAccount, peer: String, state: State<'_, AppState>) -> Result<(), CommandError> {
    state.friends.chat_typing(&account, &peer).await.map_err(CommandError::internal)
}
