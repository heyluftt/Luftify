import type { CSSProperties } from "react";
import { t } from "../../i18n";
import { useOutputVolume } from "./useOutputVolume";
import { flushLocalGain, LOCAL_VOLUME_STEP, localVolumeAdjustment, localVolumePercent, useLocalVolume } from "../local-music/localVolume";
import { volumeCoordinator } from "../playback/VolumeCommandCoordinator";
import { mappedVolume, spotifyToUi } from "./audioControl";
import type { AudioControlSettings } from "../../types/tauri";
import { useSmoothVolumeWheel } from "./useSmoothVolumeWheel";

export function VolumeSlider({
  settings,
  large = false,
  compact = false,
  showPercentage = false,
  ariaLabel = t("audio.volume"),
}: {
  settings: AudioControlSettings;
  large?: boolean;
  compact?: boolean;
  showPercentage?: boolean;
  ariaLabel?: string;
}) {
  const { local, connected, muted, volume } = useOutputVolume();
  const curve = settings.enabled ? settings.curve : "linear";
  const uiValue = muted ? 0 : local ? volume : spotifyToUi(volume, curve);
  const change = (value: number, createdAtMs = Date.now()) => {
    if (local) useLocalVolume.getState().set(value);
    else volumeCoordinator.changeMapped(mappedVolume(value, curve), createdAtMs);
  };
  const wheel = useSmoothVolumeWheel({
    enabled: settings.enabled && settings.wheelEnabled && connected,
    stepPercent: settings.stepPercent,
    ...(local ? { wheelStep: localVolumeAdjustment(uiValue, settings.stepPercent) } : {}),
    value: uiValue,
    onChange: (value) => {
      if (local) change(value);
      else volumeCoordinator.setMapped(mappedVolume(value, curve), Date.now());
    },
    onCommit: () => local ? flushLocalGain() : volumeCoordinator.whenIdle(),
  });
  const className = [
    "volume-slider-control",
    large ? "large" : "",
    compact ? "compact" : "",
    wheel.isWheelAdjusting ? "is-wheel-adjusting" : "",
  ].filter(Boolean).join(" ");

  const displayPercent = local ? localVolumePercent(wheel.displayValue) : Math.round(wheel.displayValue * 100);

  return <div className={className}>
    <input
      disabled={!connected}
      aria-label={ariaLabel}
      type="range"
      min={0}
      max={1}
      step={local ? LOCAL_VOLUME_STEP : 0.01}
      aria-valuetext={local ? `${displayPercent}%` : undefined}
      value={wheel.displayValue}
      style={{ "--volume": `${wheel.displayValue * 100}%` } as CSSProperties}
      onPointerDown={(event) => {
        wheel.stopWheelPreview();
        if (!local) volumeCoordinator.beginDrag();
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* synthetic and legacy pointers may not support capture */ }
      }}
      onInput={(event) => change(Number(event.currentTarget.value), Date.now())}
      onPointerUp={() => { if (!local) volumeCoordinator.commit(); }}
      onPointerCancel={() => { if (!local) volumeCoordinator.cancelDrag(); }}
      onLostPointerCapture={() => { if (!local) volumeCoordinator.cancelDrag(); }}
      onBlur={() => { if (!local) volumeCoordinator.cancelDrag(); }}
      onWheel={wheel.onWheel}
    />
    {showPercentage && <output>{displayPercent}%</output>}
  </div>;
}
