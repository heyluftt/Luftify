import { Cable, Check, Gamepad2, Layers2, ListMusic, Zap } from "lucide-react";
import { t } from "../../i18n";
import { THEME_CHOICES } from "../../themes/themeChoices";
import { useGlassThrough } from "../theme/glass/glassThrough";
import { AerisPreview } from "../theme/aeris/AerisPreview";
import { usePixelpopMusic } from "../theme/pixelpop/pixelpopMusic";
import { PixelpopPreview } from "../theme/pixelpop/PixelpopPreview";
import { useModularMusic } from "../theme/modular/modularMusic";
import { ModularPreview } from "../theme/modular/ModularPreview";
import { useMotionChoice, type MotionChoice } from "../motion/motionLevel";
import { SectionHeading, SelectRow, SettingsGroup, ToggleRow } from "./SettingsPrimitives";

export function AppearanceSettings({
  selected,
  nowPlayingListNavigationEnabled,
  onSelect,
  onNowPlayingListNavigationEnabled,
}: {
  selected: string;
  nowPlayingListNavigationEnabled: boolean;
  onSelect: (theme: string) => void;
  onNowPlayingListNavigationEnabled: (enabled: boolean) => void;
}) {
  return (
    <section id="settings-appearance" className="settings-section">
      <SectionHeading index="02" title={t("settings.appearance.title")} />
      <div className="theme-options">
        {THEME_CHOICES.map(([id, labelKey, Icon]) => (
          <button type="button" key={id} data-theme-option={id} aria-pressed={selected === id} className={selected === id ? "theme-option active" : "theme-option"} onClick={() => onSelect(id)}>
            {id === "aeris" ? <AerisPreview /> : id === "pixelpop" ? <PixelpopPreview /> : id === "modular" ? <ModularPreview /> : <span className="theme-preview" aria-hidden="true"><i /><i /><i /></span>}
            <span className="theme-option-copy"><Icon /><strong>{t(labelKey)}</strong></span>
            {selected === id && <span className="theme-selected-label"><Check />{t("settings.theme.active")}</span>}
          </button>
        ))}
      </div>
      {selected === "glass" && <GlassThroughToggle />}
      {selected === "pixelpop" && <PixelpopMusicToggle />}
      {selected === "modular" && <ModularMusicToggle />}
      <SettingsGroup title={t("settings.lists.title")}>
        <div className="settings-list">
          <ToggleRow
            icon={ListMusic}
            label={t("settings.lists.highlight")}
            description={t("settings.lists.highlightHint")}
            checked={nowPlayingListNavigationEnabled}
            onChange={onNowPlayingListNavigationEnabled}
          />
        </div>
      </SettingsGroup>
      <MotionSettings />
    </section>
  );
}

function GlassThroughToggle() {
  const { enabled, set } = useGlassThrough();
  return <div className="settings-list theme-extra">
    <ToggleRow icon={Layers2} label={t("settings.theme.glassThrough")} checked={enabled} onChange={set} />
  </div>;
}

function PixelpopMusicToggle() {
  const { enabled, set } = usePixelpopMusic();
  return <div className="settings-list theme-extra">
    <ToggleRow icon={Gamepad2} label={t("settings.theme.pixelpopMusic")} checked={enabled} onChange={set} />
  </div>;
}

function ModularMusicToggle() {
  const { enabled, set } = useModularMusic();
  return <div className="settings-list theme-extra">
    <ToggleRow icon={Cable} label={t("settings.theme.modularMusic")} checked={enabled} onChange={set} />
  </div>;
}

const motionChoices: MotionChoice[] = ["system", "full", "subtle", "off"];

function MotionSettings() {
  const { choice, set, quietGames, setQuietGames } = useMotionChoice();
  return (
    <SettingsGroup title={t("settings.motion.title")}>
      <div className="settings-list">
        <SelectRow icon={Zap} label={t("settings.motion.label")} value={choice} onChange={set}>
          {motionChoices.map((value) => <option key={value} value={value}>{t(`settings.motion.${value}`)}</option>)}
        </SelectRow>
        <ToggleRow icon={Gamepad2} label={t("settings.motion.quietGames")} description={t("settings.motion.quietGamesHint")} checked={quietGames} onChange={setQuietGames} />
      </div>
    </SettingsGroup>
  );
}
