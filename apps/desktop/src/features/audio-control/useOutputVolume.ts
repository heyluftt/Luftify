import { useLocalPlayback } from "../local-music/localMusic";
import { useLocalVolume } from "../local-music/localVolume";
import { volumeCoordinator } from "../playback/VolumeCommandCoordinator";
import { usePlayback } from "../playback/usePlayback";
import { usePlayerStore } from "../../stores/playerStore";
import type { AudioControlSettings } from "../../types/tauri";

export function useOutputVolume() {
  const { playback, connected } = usePlayback();
  const local = useLocalPlayback((state) => state.selection !== null);
  const localVolume = useLocalVolume((state) => state.volume);
  const localMuted = useLocalVolume((state) => state.muted);
  return {
    local,
    connected: local || connected,
    volume: local ? localVolume : playback?.volume ?? 0,
    muted: local ? localMuted : Boolean(playback?.isMuted),
  };
}

export function currentOutputVolume() {
  if (useLocalPlayback.getState().selection) {
    const { volume, muted } = useLocalVolume.getState();
    return { volume, isMuted: muted };
  }
  return usePlayerStore.getState().playback;
}

export function toggleOutputMute(settings: AudioControlSettings): void {
  if (useLocalPlayback.getState().selection) {
    useLocalVolume.getState().toggleMute(settings.rememberBeforeMute);
  } else {
    void volumeCoordinator.toggleMute();
  }
}
