//! Private text chats. Message IDs are ordered server-side; client IDs make retries idempotent.
use crate::SocialProfile;
use serde::{Deserialize, Serialize};

pub const MAX_CHAT_CHARS: usize = 2000;
pub const CHAT_PAGE_SIZE: usize = 50;
pub const MAX_REACTION_CHARS: usize = 16;
pub const CHAT_QUOTE_CHARS: usize = 160;

fn is_false(value: &bool) -> bool {
    !*value
}

/// zitat über einer antwort, gekürzt
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatQuote {
    pub id: i64,
    pub sender_id: String,
    pub body: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatReaction {
    pub profile_id: String,
    pub emoji: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatMessage {
    pub id: i64,
    pub client_id: String,
    pub sender_id: String,
    pub body: String,
    pub created_at_ms: i64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reply_to: Option<ChatQuote>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub edited_at_ms: Option<i64>,
    /// nur in `changed`
    #[serde(default, skip_serializing_if = "is_false")]
    pub deleted: bool,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub reactions: Vec<ChatReaction>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatConversation {
    pub profile: SocialProfile,
    pub last_message: Option<ChatMessage>,
    #[serde(default)]
    pub last_incoming: Option<ChatMessage>,
    pub unread: u32,
    /// Up to which message id the friend has read this chat; older servers send nothing.
    #[serde(default)]
    pub peer_read: i64,
    #[serde(default, skip_serializing_if = "is_false")]
    pub typing: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatPage {
    pub messages: Vec<ChatMessage>,
    pub has_more: bool,
    /// bearbeitet, gelöscht oder mit neuer reaktion seit `since`
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub changed: Vec<ChatMessage>,
    /// kommt beim nächsten mal als `since` zurück
    #[serde(default)]
    pub rev: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatSend {
    pub client_id: String,
    pub body: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reply_to: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatEdit {
    pub body: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatReact {
    /// None nimmt die eigene weg
    #[serde(default)]
    pub emoji: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatRead {
    pub through: i64,
}
