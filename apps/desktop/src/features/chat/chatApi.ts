import { invoke } from "@tauri-apps/api/core";
import type { SocialProfile } from "../friends/friendsTypes";

export interface ChatAccount { serverUrl: string; profileId: string }
export interface ChatQuote { id: number; senderId: string; body: string }
export interface ChatReaction { profileId: string; emoji: string }
export interface ChatMessage {
  id: number; clientId: string; senderId: string; body: string; createdAtMs: number;
  replyTo?: ChatQuote; editedAtMs?: number; deleted?: boolean; reactions?: ChatReaction[];
}
export interface ChatConversation { profile: SocialProfile; lastMessage: ChatMessage | null; lastIncoming?: ChatMessage | null; unread: number; /** How far the friend has read; older servers send nothing. */ peerRead?: number; typing?: boolean }
export interface ChatPage { messages: ChatMessage[]; hasMore: boolean; changed?: ChatMessage[]; rev?: number }
export const chatApi = {
  inbox: (account: ChatAccount) => invoke<ChatConversation[]>("chat_inbox", { account }),
  messages: (account: ChatAccount, peer: string, cursor?: { before?: number; after?: number; since?: number }) => invoke<ChatPage>("chat_messages", { account, peer, ...cursor }),
  send: (account: ChatAccount, peer: string, clientId: string, body: string, replyTo?: number) =>
    invoke<ChatMessage>("chat_send", { account, peer, input: { clientId, body, ...(replyTo ? { replyTo } : {}) } }),
  read: (account: ChatAccount, peer: string, through: number) => invoke<{ through: number }>("chat_read", { account, peer, through }),
  edit: (account: ChatAccount, peer: string, id: number, body: string) => invoke<ChatMessage>("chat_edit", { account, peer, id, body }),
  remove: (account: ChatAccount, peer: string, id: number) => invoke<null>("chat_delete", { account, peer, id }),
  react: (account: ChatAccount, peer: string, id: number, emoji: string | null) => invoke<ChatMessage>("chat_react", { account, peer, id, emoji }),
  typing: (account: ChatAccount, peer: string) => invoke<null>("chat_typing", { account, peer }),
};
export const chatKey = (account: ChatAccount) => ["chat", account.serverUrl, account.profileId] as const;
export const inboxKey = (account: ChatAccount) => [...chatKey(account), "inbox"] as const;
export const threadKey = (account: ChatAccount, peer: string) => [...chatKey(account), "thread", peer] as const;
export const conversationKey = (account: ChatAccount, peer: string) => JSON.stringify([...chatKey(account), peer]);
