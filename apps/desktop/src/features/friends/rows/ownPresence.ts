import { useMemo } from "react";
import { usePlayerStore } from "../../../stores/playerStore";
import { sharedTrack } from "../../listen-together/roomQueueBatch";
import type { FriendEntry } from "../friendsTypes";

export function useOwnPresence(active: boolean): FriendEntry["presence"] | null {
  const playback = usePlayerStore((state) => (active ? state.playback : null));
  const track = playback?.currentItem ? sharedTrack(playback.currentItem) : null;
  const position = playback?.positionMs;
  const playing = Boolean(playback?.isPlaying);
  return useMemo(() => track && { online: true, track, isPlaying: playing, positionMs: position ?? null, positionAtMs: Date.now() },
    [track?.uri, playing, position]);
}
