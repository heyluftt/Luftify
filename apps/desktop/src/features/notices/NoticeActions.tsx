import { useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Check } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { t } from "../../i18n";
import { chatApi, inboxKey } from "../chat/chatApi";
import { queueChatMessage } from "../chat/sendChatMessage";
import { useChatAccount } from "../chat/useChat";
import { friendsErrorText, useFriendsControls } from "../friends/useFriends";
import type { NoticeAsk } from "./noticeStore";

/** Answering right on the notice. */
export function NoticeActions({ ask, name, onDone }: { ask: NoticeAsk; name: string; onDone: (left?: boolean) => void }) {
  if (ask.type === "chat") return <QuickReply peer={ask.peer} through={ask.through} name={name} onDone={onDone} />;
  return <YesNo ask={ask} name={name} onDone={onDone} />;
}

function YesNo({ ask, name, onDone }: { ask: Exclude<NoticeAsk, { type: "chat" }>; name: string; onDone: (left?: boolean) => void }) {
  const navigate = useNavigate();
  const { controls, mutation } = useFriendsControls();
  const invite = ask.type === "invite";
  const answer = (yes: boolean) => invite
    ? controls.send({ type: yes ? "acceptInvite" : "dismissInvite", invitationId: ask.id }, () => { onDone(yes); if (yes) navigate("/listen"); })
    : controls.send({ type: "action", action: { type: "respondRequest", requestId: ask.id, accept: yes } }, () => onDone());
  const error = friendsErrorText(mutation.error);
  return <div className="notice-actions">
    <button type="button" className="primary-button" disabled={controls.pending} onClick={() => answer(true)}>
      {!invite && <Check size={15} aria-hidden="true" />}{t(invite ? "friends.joinInvite" : "friends.accept")}</button>
    <button type="button" className="secondary-button" disabled={controls.pending} onClick={() => answer(false)}
      aria-label={t(invite ? "friends.dismissInviteFrom" : "friends.rejectRequest", { name })}>{t("friends.reject")}</button>
    {error && <small role="alert">{error}</small>}
  </div>;
}

function QuickReply({ peer, through, name, onDone }: { peer: string; through: number; name: string; onDone: () => void }) {
  const client = useQueryClient();
  const { account, online } = useChatAccount();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  if (!account) return null;
  const send = () => {
    const body = text.trim();
    if (!body || !online) return;
    queueChatMessage(client, account, peer, body);
    void chatApi.read(account, peer, through).then(() => client.invalidateQueries({ queryKey: inboxKey(account) })).catch(() => undefined);
    onDone();
  };
  if (!open) return <div className="notice-actions"><button type="button" className="secondary-button" onClick={() => setOpen(true)}>{t("chat.reply")}</button></div>;
  return <form className="notice-reply" onSubmit={(event) => { event.preventDefault(); send(); }}>
    <input autoFocus value={text} maxLength={4000} placeholder={t("chat.replyTo", { name })} aria-label={t("chat.replyTo", { name })}
      onChange={(event) => setText(event.target.value)}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setOpen(false); } }} />
    <button type="submit" disabled={!text.trim() || !online} title={t("chat.send")} aria-label={t("chat.send")}><ArrowUp size={16} aria-hidden="true" /></button>
  </form>;
}
