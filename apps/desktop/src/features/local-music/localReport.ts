import type { LocalPlaybackInfo } from "../../services/desktopApi";
import { localTrackFolder, type LocalSnapshot, type useLocalPlayback } from "./localMusic";

const POSITION_EVERY_MS = 5_000;
const SEEK_GAP_MS = 1_500;

type Selection = ReturnType<typeof useLocalPlayback.getState>["selection"];
export type SentReport = { info: LocalPlaybackInfo | null; id: string | undefined; at: number };

export function localReport(selection: Selection, snapshot: LocalSnapshot | null, volume: number): LocalPlaybackInfo | null {
  if (!selection) return null;
  const phase = snapshot?.phase ?? "loading";
  return {
    title: selection.track.name,
    folder: localTrackFolder(selection.track),
    // no flicker to paused between two songs
    playing: phase === "playing" || phase === "loading",
    positionMs: Math.round(snapshot?.positionMs ?? 0),
    durationMs: Math.round(snapshot?.durationMs ?? 0),
    volume,
    canPrevious: selection.index > 0,
    canNext: selection.index < selection.tracks.length - 1,
  };
}

export function reportIsDue(sent: SentReport | undefined, info: LocalPlaybackInfo | null, id: string | undefined, now: number): boolean {
  if (!sent || sent.id !== id || !sent.info || !info) return !sent || sent.id !== id || sent.info !== info;
  const last = sent.info;
  if (last.playing !== info.playing || last.durationMs !== info.durationMs || last.volume !== info.volume
    || last.canPrevious !== info.canPrevious || last.canNext !== info.canNext) return true;
  const passed = now - sent.at;
  const expected = last.positionMs + (last.playing ? passed : 0);
  return Math.abs(info.positionMs - expected) > (last.playing ? SEEK_GAP_MS : 0) || (info.playing && passed >= POSITION_EVERY_MS);
}
