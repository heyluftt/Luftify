import { SmilePlus, X } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { t } from "../../../i18n";
import { PROFILE_EMOJIS } from "../appearance";

export function EmojiField({ value, disabled, onChange, children }: {
  value: string | null;
  disabled: boolean;
  onChange: (emoji: string | null) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const choose = (emoji: string | null) => {
    onChange(emoji);
    setOpen(false);
    trigger.current?.focus();
  };
  // focus only, choosing would close the list
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const choices = [...event.currentTarget.querySelectorAll("button")];
    const at = choices.indexOf(event.target as HTMLButtonElement);
    const columns = getComputedStyle(event.currentTarget).gridTemplateColumns.split(" ").length;
    const moves: Record<string, number> = {
      ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + columns, ArrowUp: at - columns, Home: 0, End: choices.length - 1,
    };
    const next = moves[event.key];
    if (at < 0 || next === undefined) return;
    event.preventDefault();
    choices[next]?.focus();
  };
  const selected = PROFILE_EMOJIS.some((emoji) => emoji === value) ? value : null;

  return <>
    <div className="own-profile-bio-row">
      <button ref={trigger} type="button" className="own-profile-bio-emoji" aria-expanded={open} aria-controls="studio-emojis" disabled={disabled}
        title={t("appearance.emoji")} aria-label={t("appearance.emoji")} onClick={() => setOpen(!open)}>
        {value ?? <SmilePlus size={18} aria-hidden="true" />}
      </button>
      {children}
    </div>
    {open && <div id="studio-emojis" className="own-profile-emojis" role="radiogroup" aria-label={t("appearance.emoji")} onKeyDown={onKey}>
      <button type="button" role="radio" aria-checked={!value} tabIndex={selected ? -1 : 0} disabled={disabled} onClick={() => choose(null)}
        title={t("appearance.emojiNone")} aria-label={t("appearance.emojiNone")}><X size={15} aria-hidden="true" /></button>
      {PROFILE_EMOJIS.map((emoji) => <button key={emoji} type="button" role="radio" aria-checked={value === emoji} tabIndex={selected === emoji ? 0 : -1} disabled={disabled}
        aria-label={emoji} onClick={() => choose(emoji)}>{emoji}</button>)}
    </div>}
  </>;
}
