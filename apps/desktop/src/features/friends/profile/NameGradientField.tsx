import { ArrowLeftRight, ChevronDown, RotateCcw } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { t, type MessageKey } from "../../../i18n";
import { matchingNameColor } from "../color/color";
import { ColorPicker } from "../color/ColorPicker";
import { NAME_GRADIENTS } from "./nameGradients";
import { navigateChoices } from "./LookChoice";

type End = "from" | "to";

export function NameGradientField({ on, from, to, base, disabled, onChange }: {
  on: boolean;
  from: string | null;
  to: string | null;
  /** The profile colour, where the gradient starts without its own colour. */
  base: string;
  disabled: boolean;
  onChange: (change: { nameGradient?: boolean; nameFrom?: string | null; nameColor?: string | null }) => void;
}) {
  const [editing, setEditing] = useState<End | "presets" | null>(null);
  const start = from ?? base;
  const end = to ?? matchingNameColor(start);
  const preset = NAME_GRADIENTS.find((gradient) => gradient.from === from && gradient.to === to)?.key;
  const open = (next: End | "presets") => setEditing(editing === next ? null : next);

  return <div className="look-name-field">
    <label className="own-profile-toggle">
      <strong>{t("appearance.nameGradient")}</strong>
      <span className="switch"><input type="checkbox" checked={on} disabled={disabled}
        onChange={(event) => onChange({ nameGradient: event.currentTarget.checked })} /><span /></span>
    </label>
    {on && <>
      <div className="look-gradient-bar" style={{ "--from": start, "--to": end } as CSSProperties}>
        {(["from", "to"] as const).map((side) => <button key={side} type="button" className="look-gradient-end" data-side={side} aria-expanded={editing === side} disabled={disabled}
          title={t(side === "from" ? "profileLook.gradientFrom" : "profileLook.gradientTo")} aria-label={t(side === "from" ? "profileLook.gradientFrom" : "profileLook.gradientTo")}
          onClick={() => open(side)}><i style={{ background: side === "from" ? start : end }} aria-hidden="true" /></button>)}
        <i className="look-gradient-line" aria-hidden="true" />
        <button type="button" className="icon-button" disabled={disabled} title={t("profileLook.gradientSwap")} aria-label={t("profileLook.gradientSwap")}
          onClick={() => onChange({ nameFrom: end, nameColor: start })}><ArrowLeftRight size={15} aria-hidden="true" /></button>
        <button type="button" className="look-gradient-presets" aria-expanded={editing === "presets"} disabled={disabled} onClick={() => open("presets")}>
          {t("friendsPage.presets")}<ChevronDown size={14} aria-hidden="true" />
        </button>
      </div>
      {editing === "presets" && <div className="look-gradients" role="radiogroup" aria-label={t("profileLook.gradientPresets")} onKeyDown={navigateChoices}>
        <button type="button" role="radio" aria-checked={!from && !to} disabled={disabled} title={t("profileLook.gradientAuto")} aria-label={t("profileLook.gradientAuto")}
          style={{ "--from": base, "--to": matchingNameColor(base) } as CSSProperties}
          onClick={() => onChange({ nameFrom: null, nameColor: null })}><i aria-hidden="true" /></button>
        {NAME_GRADIENTS.map((gradient) => <button key={gradient.key} type="button" role="radio" aria-checked={preset === gradient.key} disabled={disabled}
          title={t(`profileLook.gradient.${gradient.key}` as MessageKey)} aria-label={t(`profileLook.gradient.${gradient.key}` as MessageKey)}
          style={{ "--from": gradient.from, "--to": gradient.to } as CSSProperties}
          onClick={() => onChange({ nameFrom: gradient.from, nameColor: gradient.to })}><i aria-hidden="true" /></button>)}
      </div>}
      {(editing === "from" || editing === "to") && <div className="look-gradient-editor">
        <ColorPicker value={editing === "from" ? start : end} disabled={disabled}
          onChange={(hex) => onChange(editing === "from" ? { nameFrom: hex } : { nameColor: hex })} />
        {(editing === "from" ? from : to) && <button type="button" className="text-button" disabled={disabled}
          onClick={() => onChange(editing === "from" ? { nameFrom: null } : { nameColor: null })}>
          <RotateCcw size={13} aria-hidden="true" />{t(editing === "from" ? "profileLook.gradientFromReset" : "profileLook.gradientToReset")}
        </button>}
      </div>}
    </>}
  </div>;
}
