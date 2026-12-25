import { create } from "zustand";
import { desktopApi } from "../../services/desktopApi";
import { useListenRoomState } from "./guestLock";
import { roomSelectionIntent } from "./roomSelectionIntent";

const KEY = "luftify.room.shuffle";

function stored(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export const useRoomShuffle = create<{ on: boolean }>(() => ({ on: stored() }));

/** also mixes whats already waiting */
export function setRoomShuffle(on: boolean): void {
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* private mode */ }
  useRoomShuffle.setState({ on });
  const status = useListenRoomState.getState().status;
  if (!on || !status?.roomId || roomSelectionIntent(status) !== "now") return;
  const all = status.role === "host" || status.queuePolicy !== "ownSongs";
  const blocks = new Set<string>();
  for (const entry of status.queue?.items ?? []) {
    if (entry.group && (all || entry.addedById === status.youId)) blocks.add(entry.group.id);
  }
  const roomId = status.roomId;
  void (async () => {
    for (const id of blocks) await desktopApi.listenTogetherQueueEdit(roomId, { type: "shuffleGroup", id }).catch(() => undefined);
  })();
}
