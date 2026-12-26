import { t } from "../../i18n";
import { PICKER_EMOJI } from "./chatEmoji";

export function ChatEmojiGrid({ onPick }: { onPick: (emoji: string) => void }) {
  return <div className="chat-emoji-grid" role="group" aria-label={t("chat.emoji")}>
    {PICKER_EMOJI.map((emoji) => <button key={emoji} type="button" onClick={() => onPick(emoji)}>{emoji}</button>)}
  </div>;
}
