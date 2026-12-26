import { useEffect, useMemo, useState } from "react";
import { chatApi, conversationKey, type ChatAccount } from "./chatApi";
import { useChatInbox } from "./useChat";

const SIGN_EVERY_MS = 3000;
const SHOWN_MS = 6000;
const lastSign = new Map<string, number>();

/** höchstens alle paar sekunden */
export function signalTyping(account: ChatAccount, peer: string) {
  const key = conversationKey(account, peer);
  const now = Date.now();
  if (now - (lastSign.get(key) ?? 0) < SIGN_EVERY_MS) return;
  lastSign.set(key, now);
  void chatApi.typing(account, peer).catch(() => undefined);
}

/** wer gerade schreibt; verblasst von selbst */
export function useTypingPeers(): ReadonlySet<string> {
  const inbox = useChatInbox();
  const until = inbox.dataUpdatedAt + SHOWN_MS;
  const [, tick] = useState(0);
  const writing = useMemo(() => (inbox.data ?? []).filter((chat) => chat.typing).map((chat) => chat.profile.id), [inbox.data]);
  useEffect(() => {
    const left = until - Date.now();
    if (!writing.length || left <= 0) return;
    const timer = window.setTimeout(() => tick((value) => value + 1), left + 50);
    return () => window.clearTimeout(timer);
  }, [until, writing]);
  return useMemo(() => new Set(until > Date.now() ? writing : []), [until, writing, Date.now() > until]);
}
