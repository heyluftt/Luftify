import { listen } from "@tauri-apps/api/event";
import { TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { t } from "../../i18n";
import { usePlayerStore } from "../../stores/playerStore";
import { isPlaybackClockLive } from "./playbackClock";
import { clearPlayFailure, showPlayFailed, usePlayFailure, type PlayFailReason } from "./playFailure";

// the song from before may report back right after a failed click
const SETTLE_MS = 1_500;

type PlayerState = ReturnType<typeof usePlayerStore.getState>;
const liveSong = ({ playback }: PlayerState) =>
  playback?.isPlaying && isPlaybackClockLive(playback.clockReady) ? playback.currentItem?.uri : undefined;

export function usePlayFailReason(): PlayFailReason | undefined {
  const reason = usePlayFailure((store) => store.reason);

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void listen<unknown>("player://play-failed", ({ payload }) => showPlayFailed(payload)).then((stop) => {
      if (disposed) stop();
      else unlisten = stop;
    }).catch(() => undefined);
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    if (!reason) return;
    return usePlayerStore.subscribe((state, before) => {
      const song = liveSong(state);
      if (song && song !== liveSong(before) && Date.now() - usePlayFailure.getState().atMs > SETTLE_MS) clearPlayFailure();
    });
  }, [reason]);

  return reason;
}

export function PlayFailNotice({ reason }: { reason: PlayFailReason }) {
  return (
    <span className="key-wait-notice" role="alert">
      <TriangleAlert size={12} aria-hidden="true" />
      <span title={t(`shell.playFail.${reason}`)}>{t(`shell.playFail.${reason}`)}</span>
    </span>
  );
}
