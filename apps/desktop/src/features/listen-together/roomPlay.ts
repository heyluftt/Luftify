import type { MediaItem } from "@luft/protocol-types";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import { LIKED_COLLECTION_URI } from "../library/libraryPresentation";
import { useListenRoomState } from "./guestLock";
import type { ListenTogetherStatus } from "./listenTogetherTypes";
import { ROOM_QUEUE_LIMIT, addTracksToRoom, collection, sharedTrack, shuffled, type RoomAddResult } from "./roomQueueBatch";
import { roomSelectionIntent } from "./roomSelectionIntent";
import { useRoomShuffle } from "./roomShuffle";

export interface RoomPlayRequest {
  uri: string;
  name?: string | undefined;
  tracks?: MediaItem[] | undefined;
  /** clicked song, else from the top */
  startUri?: string | undefined;
  shuffle?: boolean | undefined;
}

const TRACK = /^spotify:track:/;
const LIST = /^spotify:(playlist|album):/;

export function roomTakesList(uri: string, tracks: MediaItem[] | undefined, startUri?: string): boolean {
  const intent = roomSelectionIntent(useListenRoomState.getState().status);
  if (intent === "none" || TRACK.test(uri)) return false;
  const many = (tracks?.length ?? 0) > 1;
  // a guest clicking one song adds just that one
  if (startUri) return intent === "now" && many;
  return many || LIST.test(uri);
}

export function roomPlayOrder(tracks: MediaItem[], startUri: string | undefined, shuffle: boolean, random = Math.random): MediaItem[] {
  const playable = tracks.filter((item) => sharedTrack(item));
  const at = startUri ? playable.findIndex((item) => item.uri === startUri) : -1;
  if (startUri && at < 0) return [];
  if (!shuffle) return at > 0 ? playable.slice(at) : playable;
  const rest = shuffled(playable.filter((_, index) => index !== at), random);
  return at >= 0 ? [playable[at]!, ...rest] : rest;
}

/** old playlists go, wishes stay */
export function replacedByNewList(status: ListenTogetherStatus): string[] {
  const all = status.role === "host" || status.queuePolicy !== "ownSongs";
  return (status.queue?.items ?? [])
    .filter((entry) => entry.group && (all || entry.addedById === status.youId))
    .map((entry) => entry.id);
}

async function listName(request: RoomPlayRequest, loaded: string | undefined): Promise<string> {
  if (request.name?.trim()) return request.name.trim();
  if (loaded?.trim()) return loaded.trim();
  if (request.uri === LIKED_COLLECTION_URI) return t("library.liked");
  const first = request.tracks?.[0];
  if (first?.albumName && request.uri === first.albumUri) return first.albumName;
  if (request.uri.includes(":playlist:")) {
    const known = await desktopApi.cachedPlaylists({ offset: 0, limit: 200 }).catch(() => null);
    const name = known?.items.find((entry) => entry.uri === request.uri)?.name;
    if (name) return name;
  }
  return t("listen.group.unnamed");
}

/** null when theres no room */
export async function playListInRoom(request: RoomPlayRequest): Promise<RoomAddResult | null> {
  const status = useListenRoomState.getState().status;
  const intent = roomSelectionIntent(status);
  if (!status?.roomId || intent === "none") return null;
  if (intent === "offline") throw new Error("listen.queueUnavailable");
  const loaded = request.tracks?.length ? { name: undefined, tracks: request.tracks } : await collection(request.uri);
  const order = roomPlayOrder(loaded.tracks, request.startUri, request.shuffle ?? useRoomShuffle.getState().on);
  if (!order.length) throw new Error("listen.queueNothingPlayable");
  const group = order.length > 1 ? { id: crypto.randomUUID(), name: (await listName(request, loaded.name)).slice(0, 100) } : undefined;
  if (intent === "queue") return addTracksToRoom(status, order, false, group);

  const roomId = status.roomId;
  await desktopApi.listenTogetherQueueEdit(roomId, { type: "playNow", track: sharedTrack(order[0]!)! });
  const old = replacedByNewList(status);
  let waiting = status.queue?.items.length ?? 0;
  if (old.length) {
    const removed = await desktopApi.listenTogetherQueueEdit(roomId, { type: "removeMany", ids: old }).then(() => true, () => false);
    if (removed) waiting -= old.length;
  }
  const rest = order.slice(1);
  if (!rest.length) return { added: 1, skipped: 0 };
  const free = Math.max(0, ROOM_QUEUE_LIMIT - waiting);
  if (!free) return { added: 1, skipped: rest.length };
  const result = await addTracksToRoom(status, rest, false, group, free);
  return { added: result.added + 1, skipped: result.skipped };
}

export function playListInRoomFromClick(request: RoomPlayRequest): void {
  const roomId = useListenRoomState.getState().status?.roomId;
  useListenRoomState.setState({ error: false });
  void playListInRoom(request).catch(() => {
    if (useListenRoomState.getState().status?.roomId === roomId) useListenRoomState.setState({ error: true });
  });
}
