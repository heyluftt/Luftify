import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type CSSProperties } from "react";
import { t } from "../../../i18n";
import { desktopApi } from "../../../services/desktopApi";
import { applyThemeMode, readRememberedThemeMode, registeredThemes, rememberThemeMode } from "../../../themes/theme";
import { THEME_CHOICES, type ThemeId } from "../../../themes/themeChoices";
import { rememberLook } from "../setupMarker";

const LOOKS: readonly ThemeId[] = ["dark", "glass", "calamus", "prisma", "light"];

export function StepLook({ onDone }: { onDone: () => void }) {
  const client = useQueryClient();
  const settings = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings });
  const [look, setLook] = useState<ThemeId>(() => (readRememberedThemeMode() ?? settings.data?.theme ?? "dark") as ThemeId);

  const save = async () => {
    rememberLook();
    onDone();
    // name was just written into them
    const next = { ...await desktopApi.settings(), theme: look };
    await desktopApi.saveSettings(next);
    client.setQueryData(["settings"], next);
  };

  return <>
    <h1 id="start-title" tabIndex={-1}>{t("start.look.title")}</h1>
    <div className="start-looks" role="group" aria-labelledby="start-title">
      {LOOKS.map((id) => {
        const { colors } = registeredThemes[id];
        const label = THEME_CHOICES.find(([theme]) => theme === id)![1];
        return <button
          type="button" key={id} aria-pressed={look === id} data-look={id} data-first={look === id || undefined}
          style={{ "--look-bg": colors.background, "--look-surface": colors.surface, "--look-raised": colors.surfaceElevated, "--look-accent": colors.primary, "--look-text": colors.textPrimary } as CSSProperties}
          onClick={() => { setLook(id); void applyThemeMode(rememberThemeMode(id)); }}
        >
          <span aria-hidden="true"><i /><i /><i /><i /></span>{t(label)}
        </button>;
      })}
    </div>
    <p>{t("start.look.hint", { count: THEME_CHOICES.length })}</p>
    <div className="start-actions">
      <button type="button" className="start-main" onClick={() => void save().catch(() => undefined)}>{t("start.next")}</button>
    </div>
  </>;
}
