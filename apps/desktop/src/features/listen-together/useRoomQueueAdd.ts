import { useMutation } from "@tanstack/react-query";
import type { MediaItem } from "@luft/protocol-types";
import { t } from "../../i18n";
import { useListenRoomState } from "./guestLock";
import { playListInRoom } from "./roomPlay";
import { ROOM_QUEUE_LIMIT, addTracksToRoom, collection, shuffled, type RoomAddResult } from "./roomQueueBatch";
import { roomSelectionIntent } from "./roomSelectionIntent";
import { useRoomShuffle } from "./roomShuffle";

/** `name` makes the songs one block in the queue, named after the collection. */
export type RoomAddSource = ({ uri: string } | { tracks: MediaItem[] }) & { name?: string };
export interface RoomAddRequest {
  source: RoomAddSource;
  next?: boolean;
  play?: boolean;
}
export interface RoomAddOutcome extends RoomAddResult { played?: boolean }

/** Adds songs, a playlist or an album to the room's shared queue. */
export function useRoomQueueAdd() {
  const inRoom = useListenRoomState((state) => Boolean(state.status?.roomId) && state.status?.connection === "online");
  const mutation = useMutation({
    retry: false,
    mutationFn: async ({ source, next = false, play = false }: RoomAddRequest): Promise<RoomAddOutcome> => {
      const status = useListenRoomState.getState().status;
      if (!status?.roomId) throw new Error("listen.queueUnavailable");
      if (play) {
        const result = await playListInRoom({
          uri: "uri" in source ? source.uri : "",
          name: source.name,
          tracks: "tracks" in source ? source.tracks : undefined,
        });
        if (!result) throw new Error("listen.queueUnavailable");
        return { ...result, played: roomSelectionIntent(status) === "now" };
      }
      if (ROOM_QUEUE_LIMIT - (status.queue?.items.length ?? 0) <= 0) throw new Error("listen.queueFull");
      const loaded = "tracks" in source ? { name: source.name, tracks: source.tracks } : await collection(source.uri);
      const name = source.name ?? loaded.name;
      const list = Boolean(name) && loaded.tracks.length > 1;
      const items = list && useRoomShuffle.getState().on ? shuffled(loaded.tracks) : loaded.tracks;
      const group = list ? { id: crypto.randomUUID(), name: name!.slice(0, 100) } : undefined;
      // Read again: loading a large playlist can take a moment.
      return addTracksToRoom(useListenRoomState.getState().status ?? status, items, next, group);
    },
  });
  return { inRoom, mutation };
}

export function roomAddFeedback(mutation: { isPending: boolean; isError: boolean; isSuccess: boolean; error: unknown; data?: RoomAddOutcome | undefined }): string | null {
  if (mutation.isPending) return t("listen.room.adding");
  if (mutation.isError) {
    const message = mutation.error instanceof Error ? mutation.error.message : typeof mutation.error === "string" ? mutation.error : "";
    if (message === "listen.queueFull") return t("listen.queueFull");
    if (message === "listen.queueNothingPlayable") return t("listen.queueNothingPlayable");
    if (message === "listen.queueUncertain") return t("listen.queueUncertain");
    if (message === "listen.queueUnavailable") return t("listen.queueUnavailable");
    return t("listen.queueConflict");
  }
  if (mutation.isSuccess && mutation.data) {
    const { added, skipped, played } = mutation.data;
    if (skipped) return t("listen.room.addedPartial", { n: added, skipped });
    if (played) return t("listen.room.started", { n: added });
    return t(added === 1 ? "listen.room.addedOne" : "listen.room.added", { n: added });
  }
  return null;
}
