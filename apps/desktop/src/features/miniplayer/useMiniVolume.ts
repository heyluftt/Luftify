import { useEffect, useRef, useState } from "react";
import type { LocalPlaybackInfo } from "../../services/desktopApi";
import { desktopApi } from "../../services/desktopApi";
import { mappedVolume, spotifyToUi, useAudioControlSettings } from "../audio-control/audioControl";
import { useOutputVolume } from "../audio-control/useOutputVolume";
import { useSmoothVolumeWheel } from "../audio-control/useSmoothVolumeWheel";
import { localVolumeAdjustment } from "../local-music/localVolume";
import { volumeCoordinator } from "../playback/VolumeCommandCoordinator";

const STAYS_MS = 1_800;

/** Volume for the whole card: the wheel works anywhere on it, the slider only shows while needed. */
export function useMiniVolume(local: LocalPlaybackInfo | null) {
  const audio = useAudioControlSettings();
  const spotify = useOutputVolume();
  const curve = audio.enabled ? audio.curve : "linear";
  const value = local ? local.volume : spotify.muted ? 0 : spotifyToUi(spotify.volume, curve);
  const connected = local !== null || spotify.connected;
  const [open, setOpen] = useState(false);
  const [touched, setTouched] = useState(0);
  const audible = useRef(.5);
  if (value > 0) audible.current = value;

  const sendLocal = (volume: number) => void desktopApi.sendLocalAction({ type: "volume", value: volume }).catch(() => undefined);
  const keepOpen = () => { setOpen(true); setTouched((count) => count + 1); };
  const wheel = useSmoothVolumeWheel({
    enabled: audio.enabled && audio.wheelEnabled && connected,
    stepPercent: audio.stepPercent,
    ...(local ? { wheelStep: localVolumeAdjustment(value, audio.stepPercent) } : {}),
    value,
    onChange: (next) => {
      keepOpen();
      if (local) sendLocal(next);
      else volumeCoordinator.setMapped(mappedVolume(next, curve), Date.now());
    },
    onCommit: () => local ? undefined : volumeCoordinator.whenIdle(),
  });

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => setOpen(false), STAYS_MS);
    return () => window.clearTimeout(timer);
  }, [open, touched]);

  return {
    open,
    connected,
    value: wheel.displayValue,
    onWheel: wheel.onWheel,
    keepOpen,
    begin: () => {
      wheel.stopWheelPreview();
      if (!local) volumeCoordinator.beginDrag();
    },
    change: (next: number) => {
      keepOpen();
      if (local) sendLocal(next);
      else volumeCoordinator.changeMapped(mappedVolume(next, curve), Date.now());
    },
    commit: () => { if (!local) volumeCoordinator.commit(); },
    cancel: () => { if (!local) volumeCoordinator.cancelDrag(); },
    toggleMute: () => {
      keepOpen();
      if (local) sendLocal(value > 0 ? 0 : audible.current);
      else void volumeCoordinator.toggleMute();
    },
  };
}

export type MiniVolumeControl = ReturnType<typeof useMiniVolume>;
