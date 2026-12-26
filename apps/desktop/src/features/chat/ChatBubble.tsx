import { Check, CheckCheck } from "lucide-react";
import { memo } from "react";
import { t } from "../../i18n";
import type { ChatMessage, ChatQuote } from "./chatApi";
import { jumboEmoji } from "./chatEmoji";
import { ChatMessageBody } from "./ChatMessageBody";
import { ChatMessageTools, type ChatMessageActions } from "./ChatMessageTools";
import { messagePreview } from "./chatPreview";
import { ChatReactions } from "./ChatReactions";
import { clock, fullTime } from "./chatTime";

export function ChatQuoteView({ quote, name, onJump }: { quote: ChatQuote; name: string; onJump?: ((id: number) => void) | undefined }) {
  return <button type="button" className="chat-quote" disabled={!onJump} onClick={() => onJump?.(quote.id)}>
    <strong>{name}</strong>
    <span data-gone={!quote.body || undefined}>{quote.body ? messagePreview(quote.body) : t("chat.deletedMessage")}</span>
  </button>;
}

interface Props {
  message: ChatMessage;
  me: string;
  peerName: string;
  /** gleiche Person, gleicher Moment: davor / danach */
  joined: boolean;
  continues: boolean;
  fresh: boolean;
  flash: boolean;
  seen: boolean;
  tools: boolean;
  actions: ChatMessageActions;
}

export const ChatBubble = memo(function ChatBubble({ message, me, peerName, joined, continues, fresh, flash, seen, tools, actions }: Props) {
  const own = message.senderId === me;
  const name = (id: string) => id === me ? t("chat.you") : peerName;
  const time = clock(message.createdAtMs);
  return <div className="chat-row" data-id={message.id} data-own={own || undefined} data-joined={joined || undefined}
    data-continues={continues || undefined} data-fresh={fresh || undefined} data-flash={flash || undefined}
    onPointerEnter={() => actions.hover(message.id)}>
    <div className="chat-bubble-wrap">
      <article className="chat-bubble" data-jumbo={(!message.replyTo && jumboEmoji(message.body)) || undefined}>
        {message.replyTo && <ChatQuoteView quote={message.replyTo} name={name(message.replyTo.senderId)} onJump={actions.jump} />}
        <ChatMessageBody body={message.body} />
        {message.editedAtMs && <small className="chat-edited">{t("chat.edited")}</small>}
      </article>
      {Boolean(message.reactions?.length) && <ChatReactions reactions={message.reactions!} me={me} peerName={peerName}
        onReact={(emoji) => actions.react(message, emoji)} />}
      {!continues && <footer className="chat-meta">
        <time dateTime={new Date(message.createdAtMs).toISOString()} title={fullTime(message.createdAtMs)}>{time}</time>
        {own && (seen
          ? <span className="chat-status" data-seen title={t("chat.seen")} aria-label={t("chat.seen")}><CheckCheck size={14} aria-hidden="true" /></span>
          : <span className="chat-status" title={t("chat.sent")} aria-label={t("chat.sent")}><Check size={14} aria-hidden="true" /></span>)}
      </footer>}
    </div>
    {tools && <ChatMessageTools message={message} own={own} time={continues ? time : undefined} actions={actions} />}
  </div>;
});

export function ChatTypingBubble({ name }: { name: string }) {
  return <div className="chat-row chat-typing" role="status" aria-label={t("chat.typingName", { name })}>
    <div className="chat-bubble"><i /><i /><i /></div>
  </div>;
}
