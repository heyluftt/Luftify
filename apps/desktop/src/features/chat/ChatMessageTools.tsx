import { Check, Copy, Pencil, Plus, Reply, SmilePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { t } from "../../i18n";
import type { ChatMessage } from "./chatApi";
import { QUICK_REACTIONS } from "./chatEmoji";
import { ChatEmojiGrid } from "./ChatEmojiGrid";
import { useDismiss } from "./useDismiss";

export interface ChatMessageActions {
  hover: (id: number) => void;
  /** popup offen: leiste bleibt stehen */
  pin: (open: boolean) => void;
  react: (message: ChatMessage, emoji: string) => void;
  reply: (message: ChatMessage) => void;
  edit: (message: ChatMessage) => void;
  remove: (message: ChatMessage) => void;
  jump: (id: number) => void;
}

const POP_WIDTH = 290;

export function ChatMessageTools({ message, own, time, actions }: { message: ChatMessage; own: boolean; time?: string | undefined; actions: ChatMessageActions }) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<"react" | "delete" | null>(null);
  const [all, setAll] = useState(false);
  const [place, setPlace] = useState({ below: false, end: false });
  const [copied, setCopied] = useState(false);
  const show = (next: typeof open) => { setOpen(next); setAll(false); actions.pin(next !== null); };
  useDismiss(box, open !== null, () => show(null));
  const react = (emoji: string) => { show(null); actions.react(message, emoji); };
  const openReactions = () => {
    const list = box.current?.closest(".chat-message-list")?.getBoundingClientRect();
    const here = box.current?.getBoundingClientRect();
    if (list && here) setPlace({
      below: here.top - list.top < 290,
      end: own ? here.right - list.left >= POP_WIDTH : list.right - here.left < POP_WIDTH,
    });
    show(open === "react" ? null : "react");
  };
  const copy = () => void navigator.clipboard.writeText(message.body).then(() => {
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }).catch(() => undefined);
  return <div className="chat-tools" ref={box} data-open={open ?? undefined}>
    {open === "react" && <div className="chat-react-pop" data-below={place.below || undefined} data-end={place.end || undefined}>
      <div className="chat-react-quick">
        {QUICK_REACTIONS.map((emoji) => <button key={emoji} type="button" onClick={() => react(emoji)}>{emoji}</button>)}
        <button type="button" className="chat-react-more" title={t("chat.moreEmoji")} aria-label={t("chat.moreEmoji")} aria-expanded={all}
          onClick={() => setAll(!all)}><Plus size={16} aria-hidden="true" /></button>
      </div>
      {all && <ChatEmojiGrid onPick={react} />}
    </div>}
    <button type="button" title={t("chat.react")} aria-label={t("chat.react")} aria-expanded={open === "react"} onClick={openReactions}><SmilePlus size={16} aria-hidden="true" /></button>
    <button type="button" title={t("chat.reply")} aria-label={t("chat.reply")} onClick={() => actions.reply(message)}><Reply size={16} aria-hidden="true" /></button>
    <button type="button" title={t("chat.copy")} aria-label={t("chat.copy")} onClick={copy}>{copied ? <Check size={16} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}</button>
    {own && <button type="button" title={t("chat.edit")} aria-label={t("chat.edit")} onClick={() => actions.edit(message)}><Pencil size={15} aria-hidden="true" /></button>}
    {own && (open === "delete"
      ? <button type="button" className="chat-tools-confirm" onClick={() => { show(null); actions.remove(message); }}>{t("chat.deleteConfirm")}</button>
      : <button type="button" title={t("chat.delete")} aria-label={t("chat.delete")} onClick={() => show("delete")}><Trash2 size={15} aria-hidden="true" /></button>)}
    {time && <time>{time}</time>}
  </div>;
}
