import { t } from "../../i18n";
import type { ChatReaction } from "./chatApi";

export function ChatReactions({ reactions, me, peerName, onReact }: {
  reactions: ChatReaction[]; me: string; peerName: string; onReact: (emoji: string) => void;
}) {
  const emojis = [...new Set(reactions.map((reaction) => reaction.emoji))];
  return <div className="chat-reactions">
    {emojis.map((emoji) => {
      const from = reactions.filter((reaction) => reaction.emoji === emoji);
      const mine = from.some((reaction) => reaction.profileId === me);
      const names = from.map((reaction) => reaction.profileId === me ? t("chat.you") : peerName).join(", ");
      return <button key={emoji} type="button" data-mine={mine || undefined} title={names} aria-label={`${emoji} ${names}`}
        aria-pressed={mine} onClick={() => onReact(emoji)}>
        <span>{emoji}</span>{from.length > 1 && <b>{from.length}</b>}
      </button>;
    })}
  </div>;
}
