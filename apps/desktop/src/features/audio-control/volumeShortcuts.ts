import { t } from "../../i18n";

const KEY_NAMES: Record<string, string> = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Plus: "+" };
const MODIFIERS = new Set(["Control", "Shift", "Alt", "AltGraph", "Meta", "CapsLock", "Dead", "Process", "Unidentified", "Tab", "Escape"]);
// taken by the app itself
const RESERVED = new Set(["Ctrl+K", "Ctrl+P", "Ctrl+L", "Ctrl+Q", "Ctrl+,", "Alt+ArrowLeft", "Alt+ArrowRight"]);

type Press = Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "shiftKey" | "metaKey" | "getModifierState">;

export function shortcutFromPress(event: Press): string | null {
  if (MODIFIERS.has(event.key) || event.metaKey || event.getModifierState("AltGraph")) return null;
  if (!event.ctrlKey && !event.altKey && !/^F\d+$/.test(event.key)) return null;
  const key = event.key === " " ? "Space" : event.key === "+" ? "Plus" : event.key.length === 1 ? event.key.toUpperCase() : event.key;
  const shortcut = [event.ctrlKey && "Ctrl", event.altKey && "Alt", event.shiftKey && "Shift", key].filter(Boolean).join("+");
  return RESERVED.has(shortcut) ? null : shortcut;
}

export function shortcutKeys(shortcut: string | undefined): string[] {
  return (shortcut ?? "").split("+").map((key) => key.trim()).filter(Boolean).map((key) => {
    switch (key.toLowerCase()) {
      case "ctrl": case "strg": return t("key.ctrl");
      case "shift": case "umschalt": return t("key.shift");
      case "space": return t("settings.shortcut.space");
      default: return KEY_NAMES[key] ?? key;
    }
  });
}
