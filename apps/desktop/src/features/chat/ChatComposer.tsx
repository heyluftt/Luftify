import { useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Check, Music2, Pencil, Reply, Smile, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "../../i18n";
import { usePlayerStore } from "../../stores/playerStore";
import { spotifyOpenUrl } from "../entities/spotifyLinks";
import { conversationKey, type ChatAccount, type ChatMessage } from "./chatApi";
import { useChatDrafts } from "./chatDrafts";
import { ChatEmojiGrid } from "./ChatEmojiGrid";
import { messagePreview } from "./chatPreview";
import { editChatMessage, queueChatMessage } from "./sendChatMessage";
import { signalTyping } from "./useChatTyping";
import { useDismiss } from "./useDismiss";

const MAX = 2000;
const QUOTE = 160;

export function ChatComposer({ account, peer, peerName, disabled, lastOwn }: {
  account: ChatAccount; peer: string; peerName: string; disabled: boolean;
  /** Pfeil hoch im leeren Feld bearbeitet sie */
  lastOwn?: ChatMessage | undefined;
}) {
  const client = useQueryClient();
  const key = conversationKey(account, peer);
  const draft = useChatDrafts((state) => state.drafts[key] ?? "");
  const target = useChatDrafts((state) => state.targets[key]);
  const editing = target?.mode === "edit" ? target.message : undefined;
  const [edit, setEdit] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [emoji, setEmoji] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  useDismiss(picker, emoji, () => setEmoji(false));
  const body = editing ? edit : draft;
  const count = Array.from(body).length;
  const playing = usePlayerStore((state) => spotifyOpenUrl(state.playback?.currentItem?.uri));
  const write = (text: string) => {
    setFailed(false);
    if (editing) setEdit(text);
    else {
      useChatDrafts.getState().draft(key, text);
      if (text.trim() && !disabled) signalTyping(account, peer);
    }
  };
  const leave = () => { setFailed(false); useChatDrafts.getState().target(key, null); };
  useEffect(() => { if (editing) setEdit(editing.body); }, [editing?.id]);
  useEffect(() => { field.current?.focus(); }, [peer, target]);
  /** Puts text where the cursor is. */
  const insert = (text: string) => {
    const element = field.current;
    const start = element?.selectionStart ?? body.length;
    const end = element?.selectionEnd ?? body.length;
    write(body.slice(0, start) + text + body.slice(end));
    requestAnimationFrame(() => { element?.focus(); element?.setSelectionRange(start + text.length, start + text.length); });
  };
  /** The song playing now goes into the message as a link; the friend sees it as a card. */
  const shareSong = () => {
    if (!playing) return;
    const text = body.trim();
    write(text ? `${text} ${playing}` : playing);
    field.current?.focus();
  };
  const submit = async () => {
    const text = body.trim();
    if (!text || count > MAX || disabled || saving) return;
    if (!editing) {
      const quoted = target?.mode === "reply" ? target.message : undefined;
      useChatDrafts.getState().draft(key, "");
      useChatDrafts.getState().target(key, null);
      queueChatMessage(client, account, peer, text, quoted && { id: quoted.id, senderId: quoted.senderId, body: quoted.body.slice(0, QUOTE) });
      return;
    }
    if (text === editing.body) return leave();
    setSaving(true);
    try { await editChatMessage(client, account, peer, editing.id, text); leave(); }
    catch { setFailed(true); }
    finally { setSaving(false); }
  };
  // The field grows with the text, up to a few lines.
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [body]);
  return <form className="chat-composer" data-editing={Boolean(editing) || undefined} onSubmit={(event) => { event.preventDefault(); void submit(); }}>
    {target && <div className="chat-compose-target" data-failed={failed || undefined}>
      {editing ? <Pencil size={15} aria-hidden="true" /> : <Reply size={15} aria-hidden="true" />}
      <span>
        <strong>{failed ? t("chat.actionFailed") : editing ? t("chat.editing") : t("chat.replyTo", { name: target.message.senderId === account.profileId ? t("chat.yourself") : peerName })}</strong>
        <small>{messagePreview(target.message.body)}</small>
      </span>
      <button type="button" className="icon-button" title={t("chat.cancel")} aria-label={t("chat.cancel")} onClick={leave}><X size={16} aria-hidden="true" /></button>
    </div>}
    <div className="chat-compose-row">
      <div className="chat-emoji" ref={picker}>
        {emoji && <div className="chat-emoji-pop"><ChatEmojiGrid onPick={insert} /></div>}
        <button type="button" className="icon-button" title={t("chat.emoji")} aria-label={t("chat.emoji")} aria-expanded={emoji}
          onClick={() => setEmoji(!emoji)}><Smile size={19} aria-hidden="true" /></button>
      </div>
      <textarea ref={field} value={body} rows={1} maxLength={4000} aria-label={t("chat.placeholder")} placeholder={t("chat.placeholder")}
        onChange={(event) => write(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void submit(); }
          else if (event.key === "Escape" && target) { event.preventDefault(); leave(); }
          else if (event.key === "ArrowUp" && !body && !target && lastOwn && !disabled) {
            event.preventDefault();
            useChatDrafts.getState().target(key, { mode: "edit", message: lastOwn });
          }
        }} />
      {count > MAX - 200 && <small className="chat-count" data-over={count > MAX || undefined}>{count}/{MAX}</small>}
      {!editing && <button type="button" className="icon-button" disabled={disabled || !playing}
        title={t("chat.shareSong")} aria-label={t("chat.shareSong")} onClick={shareSong}><Music2 size={18} aria-hidden="true" /></button>}
      <button type="submit" className="chat-send" disabled={disabled || saving || !body.trim() || count > MAX}
        aria-label={t(editing ? "chat.save" : "chat.send")} title={t(editing ? "chat.save" : "chat.send")}>
        {editing ? <Check size={18} aria-hidden="true" /> : <ArrowUp size={19} aria-hidden="true" />}
      </button>
    </div>
  </form>;
}
