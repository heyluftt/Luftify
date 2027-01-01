import { useState, type CSSProperties } from "react";
import { t } from "../../i18n";
import type { MiniPlayerSettings } from "../../types/tauri";
import { MiniFormPicker } from "./MiniFormPicker";

type Update = (patch: Partial<MiniPlayerSettings>) => void;

export function MiniPlayerTuning({ settings, update }: { settings: MiniPlayerSettings; update: Update }) {
  return (
    <div className="mini-tuning">
      <MiniFormPicker value={settings.form} onChange={(form) => update({ form })} />
      <SizeRange scale={settings.scale} onChange={(scale) => update({ scale })} />
      <Range label={t("miniplayer.opacity")} min={35} max={100} value={settings.opacityPercent} onChange={(opacityPercent) => update({ opacityPercent })} />
      <Toggle label={t("miniplayer.alwaysOnTop")} checked={settings.alwaysOnTop} onChange={(alwaysOnTop) => update({ alwaysOnTop })} />
      <Toggle label={t("miniplayerUi.lyrics")} checked={settings.lyrics} onChange={(lyrics) => update({ lyrics })} />
      <Toggle label={t("miniplayer.clickThrough")} checked={settings.clickThrough} onChange={(clickThrough) => update({ clickThrough })} />
    </div>
  );
}

/** Resizes on release, else the slider runs away from the pointer. */
function SizeRange({ scale, onChange }: { scale: number; onChange: (scale: number) => void }) {
  const [draft, setDraft] = useState<number | null>(null);
  const commit = () => {
    if (draft === null) return;
    onChange(draft / 100);
    setDraft(null);
  };
  return <Range label={t("miniplayer.scale")} min={75} max={150} step={5} value={draft ?? Math.round(scale * 100)} onChange={setDraft} onCommit={commit} />;
}

function Range({ label, min, max, step = 1, value, onChange, onCommit }: {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  onCommit?: () => void;
}) {
  return (
    <label className="mini-tune-range">
      <span>{label}</span>
      <input className="mini-range" type="range" min={min} max={max} step={step} value={value} style={{ "--fill": `${(value - min) / (max - min) * 100}%` } as CSSProperties} onChange={(event) => onChange(Number(event.currentTarget.value))} onPointerUp={onCommit} onKeyUp={onCommit} onBlur={onCommit} />
      <output>{value}%</output>
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="mini-tune-toggle">
      <span>{label}</span>
      <span className="switch"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.currentTarget.checked)} /><span /></span>
    </label>
  );
}
