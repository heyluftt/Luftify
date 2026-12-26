import type { ChatMessage } from "./chatApi";

export interface ChatThreadData { messages: ChatMessage[]; cursor: number; hasOlder: boolean; rev: number }
/** Keep the polling cursor separate: a just-sent reply may be ahead of unread incoming messages. */
export function mergeChatMessages(previous: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const entries = new Map(previous.map((message) => [message.id, message]));
  incoming.forEach((message) => entries.set(message.id, message));
  return [...entries.values()].sort((a, b) => a.id - b.id);
}

/** was nicht geladen ist, bleibt ungeladen */
export function applyChatChanges(messages: ChatMessage[], changed: ChatMessage[] | undefined): ChatMessage[] {
  if (!changed?.length) return messages;
  const news = new Map(changed.map((message) => [message.id, message]));
  return messages.flatMap((message) => {
    const next = news.get(message.id) ?? message;
    if (next.deleted) return [];
    const quoted = next.replyTo && news.get(next.replyTo.id);
    return [quoted && next.replyTo ? { ...next, replyTo: { ...next.replyTo, body: quoted.deleted ? "" : quoted.body } } : next];
  });
}
