import { useState } from "react";
import { AudioControlOptions } from "../features/audio-control/AudioControlOptions";
import { AudioVolumeCard } from "../features/audio-control/AudioVolumeCard";
import { EqualizerPanel } from "../features/audio-control/EqualizerPanel";
import { SpatialAudioPanel } from "../features/audio-control/SpatialAudioPanel";
import { VolumeBoostPanel } from "../features/audio-control/VolumeBoostPanel";
import { useAudioDraft } from "../features/audio-control/useAudioDraft";
import { useDspPreview } from "../features/audio-control/useDspPreview";
import { t } from "../i18n";
import type { AudioControlSettings } from "../types/tauri";

export function AudioControlPage() {
  const { settings, draft, change, saveState, ready } = useAudioDraft();
  const [bypassed, setBypassed] = useState(false);
  useDspPreview({ settings, draft, bypassed, ready });

  const updateDsp = (dsp: AudioControlSettings["dsp"]) => {
    if (!dsp.enabled && !dsp.spatial.enabled && !dsp.volumeBoostEnabled) setBypassed(false);
    change({ dsp });
  };
  const activeStages = Number(settings.dsp.enabled)
    + Number(settings.dsp.spatial.enabled)
    + Number(settings.dsp.volumeBoostEnabled && settings.dsp.volumeBoostDb > 0);

  return (
    <div className="page audio-control-page">
      <div className="page-heading split">
        <h1>{t("audio.page.title")}</h1>
        <label className="audio-master-toggle">
          <span>{t(settings.enabled ? "audio.page.active" : "audio.page.inactive")}</span>
          <span className="switch">
            <input
              type="checkbox"
              aria-label={t("audio.page.moduleToggle")}
              checked={settings.enabled}
              onChange={(event) => change({ enabled: event.currentTarget.checked })}
            />
            <span />
          </span>
        </label>
      </div>

      <AudioVolumeCard
        settings={settings}
        activeStages={activeStages}
        saveState={saveState}
        bypassed={bypassed}
        onBypassChange={setBypassed}
      />

      <VolumeBoostPanel
        settings={settings.dsp}
        moduleEnabled={settings.enabled}
        onChange={updateDsp}
      />

      <EqualizerPanel
        settings={settings.dsp}
        moduleEnabled={settings.enabled}
        onChange={updateDsp}
      />

      <SpatialAudioPanel
        settings={settings.dsp.spatial}
        moduleEnabled={settings.enabled}
        auditionBypassed={bypassed}
        onChange={(spatial) => {
          setBypassed(false);
          updateDsp({ ...settings.dsp, spatial });
        }}
      />

      {settings.enabled && <AudioControlOptions settings={settings} onChange={change} />}
    </div>
  );
}
