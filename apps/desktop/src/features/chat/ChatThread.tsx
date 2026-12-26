import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, LoaderCircle, RotateCcw, X } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { t } from "../../i18n";
import { accentColor, profileLook } from "../friends/appearance";
import type { SocialProfile } from "../friends/friendsTypes";
import { chatApi, conversationKey, threadKey, type ChatAccount, type ChatMessage } from "./chatApi";
import { ChatBubble, ChatQuoteView, ChatTypingBubble } from "./ChatBubble";
import { ChatComposer } from "./ChatComposer";
import { useChatDrafts } from "./chatDrafts";
import { mergeChatMessages, type ChatThreadData } from "./chatMessages";
import type { ChatMessageActions } from "./ChatMessageTools";
import { ChatThreadHeader } from "./ChatThreadHeader";
import { clock, dayLabel, dayStart } from "./chatTime";
import { ChatWelcome } from "./ChatWelcome";
import { deleteChatMessage, reactToMessage, sendChatMessage } from "./sendChatMessage";
import { useChatInbox, useChatThread } from "./useChat";
import { useChatRead, useChatVisible } from "./useChatRead";
import { useTypingPeers } from "./useChatTyping";

const NO_OUTGOING: never[] = [];
/** Messages from one person within five minutes share one bubble stack and one time. */
const GROUP_MS = 5 * 60_000;
const sameGroup = (a: ChatMessage | undefined, b: ChatMessage | undefined) =>
  Boolean(a && b && a.senderId === b.senderId && Math.abs(b.createdAtMs - a.createdAtMs) < GROUP_MS && dayStart(a.createdAtMs) === dayStart(b.createdAtMs));

export function ChatThread({ account: given, profile, online }: { account: ChatAccount; profile: SocialProfile; online: boolean }) {
  const client = useQueryClient();
  const account = useMemo(() => given, [given.serverUrl, given.profileId]);
  const peer = profile.id;
  const key = conversationKey(account, peer);
  const { thread, updates } = useChatThread(account, peer, online);
  const list = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const [atBottom, setAtBottom] = useState(true);
  const visible = useChatVisible();
  const outgoing = useChatDrafts((state) => state.outgoing[key] ?? NO_OUTGOING);
  const olderPosition = useRef<{ top: number; height: number } | undefined>(undefined);
  const sentCount = useRef(outgoing.length);
  /** The newest message seen at the bottom; what came after it counts as new while reading older ones. */
  const [seenThrough, setSeenThrough] = useState(0);
  /** erste ungelesene beim Öffnen, null = noch unbekannt */
  const [newFrom, setNewFrom] = useState<number | null>(null);
  const openedAt = useRef(-1);
  const [active, setActive] = useState(0);
  const pinned = useRef(false);
  const [flash, setFlash] = useState(0);
  const [failed, setFailed] = useState(false);
  const typing = useTypingPeers().has(peer) && online;
  const look = profileLook(profile);
  const inbox = useChatInbox().data;
  const chat = inbox?.find((entry) => entry.profile.id === peer);
  const messages = thread.data?.messages ?? [];
  const newestId = messages.at(-1)?.id ?? 0;
  const older = useMutation({
    mutationFn: () => chatApi.messages(account, peer, { before: thread.data?.messages[0]?.id ?? 0 }),
    onSuccess: (page) => {
      client.setQueryData<ChatThreadData>(threadKey(account, peer), (old) => old && ({ ...old, messages: mergeChatMessages(old.messages, page.messages), hasOlder: page.hasMore }));
    },
    onError: () => { olderPosition.current = undefined; },
  });
  const loadOlder = () => {
    const element = list.current;
    if (!element || !thread.data?.hasOlder || older.isPending || older.isError || !online) return;
    olderPosition.current = { top: element.scrollTop, height: element.scrollHeight };
    older.mutate();
  };
  const toBottom = () => { nearBottom.current = true; setAtBottom(true); if (list.current) list.current.scrollTop = list.current.scrollHeight; };

  useEffect(() => {
    if (newFrom !== null || !thread.data || !inbox) return;
    openedAt.current = newestId;
    const incoming = thread.data.messages.filter((message) => message.senderId !== account.profileId);
    const unread = Math.min(chat?.unread ?? 0, incoming.length);
    setNewFrom(unread ? incoming.at(-unread)?.id ?? 0 : 0);
  }, [thread.data, inbox]);
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    // Sending something yourself always shows it, also while reading older messages.
    if (outgoing.length > sentCount.current) { nearBottom.current = true; setAtBottom(true); }
    sentCount.current = outgoing.length;
    if (olderPosition.current) {
      element.scrollTop = olderPosition.current.top + element.scrollHeight - olderPosition.current.height;
      olderPosition.current = undefined;
    } else if (nearBottom.current) element.scrollTop = element.scrollHeight;
  }, [thread.data?.messages, outgoing]);
  // viele ungelesene: bei der ersten anfangen
  useLayoutEffect(() => {
    const mark = list.current?.querySelector<HTMLElement>(".chat-new");
    if (!newFrom || !mark || !list.current || mark.offsetTop >= list.current.scrollTop) return;
    setSeenThrough(newFrom - 1);
    list.current.scrollTop = Math.max(0, mark.offsetTop - 24);
  }, [newFrom]);
  // cover laden spät, die antwortleiste nimmt platz weg
  useEffect(() => {
    if (!content.current || !list.current) return;
    const observer = new ResizeObserver(() => { if (nearBottom.current && list.current) list.current.scrollTop = list.current.scrollHeight; });
    observer.observe(content.current);
    observer.observe(list.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!failed) return;
    const timer = window.setTimeout(() => setFailed(false), 4000);
    return () => window.clearTimeout(timer);
  }, [failed]);
  useLayoutEffect(() => { if (atBottom) setSeenThrough(newestId); }, [atBottom, newestId]);
  useChatRead(account, peer, thread.data?.cursor ?? 0, online && visible && atBottom && !thread.isError && !updates.isError);

  const actions = useMemo<ChatMessageActions>(() => ({
    hover: (id) => { if (!pinned.current) setActive(id); },
    pin: (open) => { pinned.current = open; },
    react: (message, emoji) => void reactToMessage(client, account, peer, message, emoji),
    reply: (message) => useChatDrafts.getState().target(key, { mode: "reply", message }),
    edit: (message) => useChatDrafts.getState().target(key, { mode: "edit", message }),
    remove: (message) => void deleteChatMessage(client, account, peer, message.id).catch(() => setFailed(true)),
    jump: (id) => {
      const row = list.current?.querySelector<HTMLElement>(`[data-id="${id}"]`);
      if (!row) return;
      row.scrollIntoView({ block: "center", behavior: "smooth" });
      setFlash(id);
      window.setTimeout(() => setFlash((current) => current === id ? 0 : current), 1600);
    },
  }), [client, account, peer, key]);

  const unseen = atBottom ? 0 : messages.filter((message) => message.id > seenThrough && message.senderId !== account.profileId).length;
  const peerRead = chat?.peerRead ?? 0;
  const lastOwn = [...messages].reverse().find((message) => message.senderId === account.profileId);
  const name = (id: string) => id === account.profileId ? t("chat.you") : profile.displayName;
  const error = thread.isError || updates.isError || older.isError;
  return <section className="chat-thread" aria-label={profile.displayName} data-accent={look.accent} style={accentColor(look.color)}>
    <ChatThreadHeader profile={profile} online={online} typing={typing} />
    <div ref={list} className="chat-message-list" role="log" aria-label={t("chat.history")} aria-live="off"
      onPointerLeave={() => { if (!pinned.current) setActive(0); }}
      onScroll={() => {
        const element = list.current!;
        nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 72;
        setAtBottom(nearBottom.current);
        if (element.scrollTop < 200) loadOlder();
      }}>
      <div ref={content} className="chat-messages">
        {older.isPending && <div className="chat-loading" role="status" aria-label={t("chat.older")}><LoaderCircle className="playlist-preparation-spinner" size={18} /></div>}
        {thread.isLoading && <div className="chat-empty"><LoaderCircle className="playlist-preparation-spinner" size={24} /></div>}
        {!thread.isLoading && !thread.isError && !messages.length && !outgoing.length && <ChatWelcome account={account} profile={profile} online={online} />}
        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const newDay = !previous || dayStart(message.createdAtMs) !== dayStart(previous.createdAtMs);
          const marked = message.id === newFrom;
          return <Fragment key={message.id}>
            {newDay && <div className="chat-day"><span>{dayLabel(message.createdAtMs)}</span></div>}
            {marked && <div className="chat-new"><span>{t("chat.newDivider")}</span></div>}
            <ChatBubble message={message} me={account.profileId} peerName={profile.displayName}
              joined={!marked && sameGroup(previous, message)} continues={messages[index + 1]?.id !== newFrom && sameGroup(message, messages[index + 1])}
              fresh={openedAt.current >= 0 && message.id > openedAt.current && message.senderId !== account.profileId} flash={flash === message.id}
              seen={peerRead >= message.id} tools={active === message.id} actions={actions} />
          </Fragment>;
        })}
        {outgoing.map((pending) => <div className="chat-row" data-own data-pending={pending.state} key={pending.clientId}>
          <div className="chat-bubble-wrap">
            <article className="chat-bubble">
              {pending.replyTo && <ChatQuoteView quote={pending.replyTo} name={name(pending.replyTo.senderId)} />}
              <p>{pending.body}</p>
            </article>
            <footer className="chat-meta">
              {pending.state === "sending"
                ? <><LoaderCircle className="playlist-preparation-spinner" size={12} aria-hidden="true" /><span>{t("chat.sending")}</span></>
                : <><span>{t("chat.notSent")}</span>
                  <button type="button" disabled={!online} onClick={() => void sendChatMessage(client, account, peer, pending)}>
                    <RotateCcw size={12} aria-hidden="true" />{t("chat.resend")}</button>
                  <button type="button" onClick={() => useChatDrafts.getState().remove(key, [pending.clientId])}>
                    <X size={12} aria-hidden="true" />{t("chat.discard")}</button></>}
              {pending.state === "sending" && <time>{clock(pending.at)}</time>}
            </footer>
          </div>
        </div>)}
        {typing && <ChatTypingBubble name={profile.displayName} />}
      </div>
    </div>
    {(error || failed) && <div className="chat-error chat-thread-error" role="alert">
      <span>{t(error ? "chat.loadFailed" : "chat.actionFailed")}</span>
      {error && <button className="icon-button" type="button" title={t("chat.retry")} aria-label={t("chat.retry")}
        onClick={() => { older.reset(); void (thread.isError ? thread.refetch() : updates.refetch()); }}><RotateCcw size={16} /></button>}
    </div>}
    {!atBottom && <button type="button" className="chat-jump" data-new={unseen > 0 || undefined} onClick={toBottom}
      aria-label={unseen === 1 ? t("chat.newOne") : unseen > 1 ? t("chat.newMany", { n: unseen }) : t("chat.latest")} title={t("chat.latest")}>
      <ArrowDown size={16} aria-hidden="true" />{unseen > 0 && <b>{unseen > 99 ? "99+" : unseen}</b>}
    </button>}
    <ChatComposer account={account} peer={peer} peerName={profile.displayName} disabled={!online || !thread.data} lastOwn={lastOwn} />
  </section>;
}
