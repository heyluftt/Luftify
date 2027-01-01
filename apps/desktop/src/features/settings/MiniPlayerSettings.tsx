import { Blend, Eye, MicVocal, MousePointer2, Pin, Scaling, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import type { MiniPlayerAutoShow } from "../../types/tauri";
import { MiniFormPicker } from "../miniplayer/MiniFormPicker";
import { useMiniPlayerSettings } from "../miniplayer/useMiniPlayerSettings";
import { SelectRow, ToggleRow } from "./SettingsPrimitives";

export function MiniPlayerSettings() {
  const { settings: draft, update } = useMiniPlayerSettings();

  return (
    <section id="settings-miniplayer" className="settings-section miniplayer-settings">
      <header className="settings-section-heading">
        <span aria-hidden="true">06</span>
        <div><h2>{t("miniplayer.settingsTitle")}</h2></div>
        <button type="button" className="secondary-button" onClick={() => void desktopApi.showMiniplayer()}>{t("miniplayerUi.open")}</button>
      </header>
      <MiniFormPicker value={draft.form} onChange={(form) => update({ form })} />
      <div className="settings-list">
        <RangeRow icon={Scaling} label={t("miniplayer.scale")} min={75} max={150} step={5} value={Math.round(draft.scale * 100)} onChange={(scale) => update({ scale: scale / 100 })} />
        <RangeRow icon={Blend} label={t("miniplayer.opacity")} min={35} max={100} value={draft.opacityPercent} onChange={(opacityPercent) => update({ opacityPercent })} />
        <ToggleRow icon={MicVocal} label={t("miniplayerUi.lyrics")} checked={draft.lyrics} onChange={(lyrics) => update({ lyrics })} />
        <ToggleRow icon={Pin} label={t("miniplayer.alwaysOnTop")} description={t("miniplayerUi.borderlessOnly")} checked={draft.alwaysOnTop} onChange={(alwaysOnTop) => update({ alwaysOnTop })} />
        <ToggleRow icon={MousePointer2} label={t("miniplayer.clickThrough")} {...(draft.clickThrough ? { description: t("miniplayerUi.unlockWith") } : {})} checked={draft.clickThrough} onChange={(clickThrough) => update({ clickThrough })} />
        <SelectRow<MiniPlayerAutoShow> icon={Eye} label={t("miniplayerUi.autoShow")} value={draft.autoShow} onChange={(autoShow) => update({ autoShow })}>
          <option value="never">{t("miniplayerUi.autoNever")}</option>
          <option value="fullscreen">{t("miniplayerUi.autoFullscreen")}</option>
          <option value="minimized">{t("miniplayerUi.autoMinimized")}</option>
        </SelectRow>
      </div>
    </section>
  );
}

function RangeRow({ icon: Icon, label, min, max, step = 1, value, onChange }: { icon: LucideIcon; label: string; min: number; max: number; step?: number; value: number; onChange: (value: number) => void }) {
  return (
    <label className="setting-row miniplayer-range-row">
      <span className="setting-icon"><Icon /></span>
      <span><strong>{label}</strong></span>
      <input className="mini-range" type="range" min={min} max={max} step={step} value={value} style={{ "--fill": `${(value - min) / (max - min) * 100}%` } as CSSProperties} onChange={(event) => onChange(Number(event.currentTarget.value))} />
      <output>{value}%</output>
    </label>
  );
}
