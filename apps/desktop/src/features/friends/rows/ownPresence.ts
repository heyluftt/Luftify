import { useMemo } from "react";
import { usePlayerStore } from "../../../stores/playerStore";
import { sharedTrack } from "../../listen-together/roomQueueBatch";
import type { FriendEntry } from "../friendsTypes";
import { alongRelation } from "../listen-along/listenAlong";
import { useFriends } from "../useFriends";

export function useOwnPresence(active: boolean): FriendEntry["presence"] | null {
  const playback = usePlayerStore((state) => (active ? state.playback : null));
  const track = playback?.currentItem ? sharedTrack(playback.currentItem) : null;
  const position = playback?.positionMs;
  const playing = Boolean(playback?.isPlaying);
  return useMemo(() => track && { online: true, track, isPlaying: playing, positionMs: position ?? null, positionAtMs: Date.now() },
    [track?.uri, playing, position]);
}

// wer bei mir mithört, zeigt meinen song: seine eigene meldung kommt später an
export function useShownFriend(friend: FriendEntry, offline: boolean, self = false): FriendEntry {
  const listener = alongRelation(useFriends().data, friend.profile.id) === "listener";
  const mine = useOwnPresence((self || listener) && !offline);
  return useMemo(() => mine ? { ...friend, presence: mine } : friend, [friend, mine]);
}
