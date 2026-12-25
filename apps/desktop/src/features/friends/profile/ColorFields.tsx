import { Pipette } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { t } from "../../../i18n";
import { PROFILE_ACCENTS, accentLabel } from "../appearance";
import { ACCENT_HEX, nearestAccent } from "../color/color";
import { ColorPicker } from "../color/ColorPicker";
import { navigateChoices } from "./LookChoice";

/**
 * Profile colour: a preset, or an own colour. The picker only opens on the
 * own swatch and closes again with it (older apps show the nearest preset).
 */
export function ProfileColorField({ accent, color, disabled, onChange }: {
  accent: string;
  color: string | null;
  disabled: boolean;
  onChange: (change: { accent: string; color: string | null }) => void;
}) {
  const [open, setOpen] = useState(false);
  const own = () => {
    setOpen(!open);
    if (!color) onChange({ accent, color: ACCENT_HEX[accent] ?? ACCENT_HEX.sky! });
  };
  return <div className="look-color-field">
    <div className="look-dots" role="radiogroup" aria-label={t("profileLook.color")} onKeyDown={navigateChoices}>
      {PROFILE_ACCENTS.map((key) => <button key={key} type="button" role="radio" aria-checked={!color && accent === key} aria-label={t(accentLabel(key))}
        title={t(accentLabel(key))} disabled={disabled} style={{ "--swatch": ACCENT_HEX[key] } as CSSProperties}
        onClick={() => { setOpen(false); onChange({ accent: key, color: null }); }} />)}
      <button type="button" role="radio" className="look-dot-own" aria-checked={Boolean(color)} aria-expanded={open} disabled={disabled}
        title={t("profileLook.colorOwn")} aria-label={t("profileLook.colorOwn")} style={color ? { "--swatch": color } as CSSProperties : undefined} onClick={own}>
        <Pipette size={13} aria-hidden="true" />
      </button>
      {color && <code>{color}</code>}
    </div>
    {open && color && <ColorPicker value={color} disabled={disabled} onChange={(hex) => onChange({ accent: nearestAccent(hex), color: hex })} />}
  </div>;
}
