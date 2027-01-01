import { useState } from "react";
import { t } from "../../i18n";
import { shortcutFromPress, shortcutKeys } from "./volumeShortcuts";

export function ShortcutField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [listening, setListening] = useState(false);
  return (
    <label className="audio-shortcut">
      <span>{label}</span>
      <input
        readOnly
        value={listening ? "" : shortcutKeys(value).join(" + ")}
        placeholder={t("audio.page.pressKeys")}
        onFocus={() => setListening(true)}
        onBlur={() => setListening(false)}
        onKeyDown={(event) => {
          if (event.key === "Tab") return;
          event.preventDefault();
          event.stopPropagation();
          const shortcut = shortcutFromPress(event.nativeEvent);
          if (shortcut) onChange(shortcut);
          if (shortcut || event.key === "Escape") event.currentTarget.blur();
        }}
      />
    </label>
  );
}
