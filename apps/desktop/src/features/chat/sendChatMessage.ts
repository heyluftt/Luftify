import type { QueryClient } from "@tanstack/react-query";
import { chatApi, conversationKey, inboxKey, threadKey, type ChatAccount, type ChatMessage, type ChatQuote } from "./chatApi";
import { useChatDrafts, type OutgoingMessage } from "./chatDrafts";
import { mergeChatMessages, type ChatThreadData } from "./chatMessages";

const put = (client: QueryClient, account: ChatAccount, peer: string, message: ChatMessage) =>
  client.setQueryData<ChatThreadData>(threadKey(account, peer), (old) => old && ({ ...old, messages: mergeChatMessages(old.messages, [message]) }));

export async function sendChatMessage(client: QueryClient, account: ChatAccount, peer: string, pending: OutgoingMessage) {
  const key = conversationKey(account, peer);
  useChatDrafts.getState().status(key, pending.clientId, "sending");
  try {
    const message = await chatApi.send(account, peer, pending.clientId, pending.body, pending.replyTo?.id);
    // An old account's async completion must not recreate its cleared private cache.
    if (!useChatDrafts.getState().outgoing[key]?.some((entry) => entry.clientId === pending.clientId)) return;
    put(client, account, peer, message);
    useChatDrafts.getState().remove(key, [pending.clientId]);
    void client.invalidateQueries({ queryKey: inboxKey(account) });
  } catch { useChatDrafts.getState().status(key, pending.clientId, "failed"); }
}

// pro gespräch nacheinander senden
const lines = new Map<string, Promise<void>>();

/** Puts a text in the outbox and sends it; the thread shows it at once. */
export function queueChatMessage(client: QueryClient, account: ChatAccount, peer: string, body: string, replyTo?: ChatQuote) {
  const key = conversationKey(account, peer);
  const pending: OutgoingMessage = { clientId: crypto.randomUUID(), body, at: Date.now(), state: "sending", ...(replyTo ? { replyTo } : {}) };
  useChatDrafts.getState().add(key, pending);
  const sent = (lines.get(key) ?? Promise.resolve()).then(() => sendChatMessage(client, account, peer, pending));
  lines.set(key, sent);
}

/** sofort sichtbar, bei fehler wieder zurück */
export async function reactToMessage(client: QueryClient, account: ChatAccount, peer: string, message: ChatMessage, emoji: string) {
  const others = (message.reactions ?? []).filter((reaction) => reaction.profileId !== account.profileId);
  const mine = message.reactions?.find((reaction) => reaction.profileId === account.profileId)?.emoji;
  const next = mine === emoji ? null : emoji;
  put(client, account, peer, { ...message, reactions: next ? [...others, { profileId: account.profileId, emoji: next }] : others });
  try { put(client, account, peer, await chatApi.react(account, peer, message.id, next)); }
  catch { put(client, account, peer, message); }
}

export async function editChatMessage(client: QueryClient, account: ChatAccount, peer: string, id: number, body: string) {
  put(client, account, peer, await chatApi.edit(account, peer, id, body));
  void client.invalidateQueries({ queryKey: inboxKey(account) });
}

export async function deleteChatMessage(client: QueryClient, account: ChatAccount, peer: string, id: number) {
  await chatApi.remove(account, peer, id);
  client.setQueryData<ChatThreadData>(threadKey(account, peer), (old) => old && ({ ...old, messages: old.messages.filter((message) => message.id !== id) }));
  void client.invalidateQueries({ queryKey: inboxKey(account) });
}
