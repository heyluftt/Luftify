import type { MediaItem } from "@luft/protocol-types";
import { desktopApi } from "../../services/desktopApi";
import type { ListenTogetherStatus, SharedQueueGroup, SharedTrack } from "./listenTogetherTypes";

/** Mirrors MAX_QUEUE_ITEMS and MAX_BATCH_TRACKS in luft-listen-together. */
export const ROOM_QUEUE_LIMIT = 200;
export const ROOM_BATCH_TRACKS = 50;
// Well below the relay's 64 KiB message limit, whatever the titles are.
const BATCH_BYTES = 40_000;

export function sharedTrack(item: MediaItem): SharedTrack | null {
  if (!item.playable || !/^spotify:track:[A-Za-z0-9]{22}$/.test(item.uri)) return null;
  return {
    provider: "spotify",
    uri: item.uri,
    title: item.title,
    artists: item.creators.map((artist) => artist.name),
    ...(item.coverUri ? { coverUri: item.coverUri } : {}),
    ...(item.durationMs ? { durationMs: item.durationMs } : {}),
  };
}

/** Split into as few messages as the relay accepts. */
export function batchTracks(tracks: SharedTrack[]): SharedTrack[][] {
  const batches: SharedTrack[][] = [];
  let batch: SharedTrack[] = [];
  let bytes = 0;
  for (const track of tracks) {
    const size = JSON.stringify(track).length + 1;
    if (batch.length && (batch.length >= ROOM_BATCH_TRACKS || bytes + size > BATCH_BYTES)) {
      batches.push(batch);
      batch = [];
      bytes = 0;
    }
    batch.push(track);
    bytes += size;
  }
  if (batch.length) batches.push(batch);
  return batches;
}

export interface RoomAddResult { added: number; skipped: number }

/**
 * Sends a selection as a few `addMany` edits, one after another, so every
 * member gets a handful of queue updates instead of one per song. With
 * `next`, batches go in reverse so the selection keeps its order up front.
 */
export async function addTracksToRoom(status: ListenTogetherStatus, items: MediaItem[], next: boolean, group?: SharedQueueGroup,
  free = Math.max(0, ROOM_QUEUE_LIMIT - (status.queue?.items.length ?? 0))): Promise<RoomAddResult> {
  if (!status.roomId) throw new Error("listen.queueUnavailable");
  const tracks = items.map(sharedTrack).filter((track): track is SharedTrack => Boolean(track));
  const taken = tracks.slice(0, free);
  if (!taken.length) throw new Error(tracks.length ? "listen.queueFull" : "listen.queueNothingPlayable");
  const batches = batchTracks(taken);
  for (const batch of next ? batches.reverse() : batches) {
    // One group across all batches, so the playlist stays one block.
    await desktopApi.listenTogetherQueueEdit(status.roomId, { type: "addMany", tracks: batch, next, ...(group ? { group } : {}) });
  }
  return { added: taken.length, skipped: items.length - taken.length };
}

export interface RoomCollection { name?: string | undefined; tracks: MediaItem[] }

/** playlist or album with its songs, cached where we have it */
export async function collection(uri: string): Promise<RoomCollection> {
  if (uri.startsWith("spotify:album:")) {
    const tracks: MediaItem[] = [];
    let name: string | undefined;
    for (let offset = 0; offset < 1000; offset += 50) {
      const page = await desktopApi.album(uri, { offset, limit: 50 });
      name = page.name;
      tracks.push(...page.tracks);
      if (!page.hasMore || !page.tracks.length) break;
    }
    return { name, tracks };
  }
  const snapshot = await desktopApi.cachedPlaylistSnapshot(uri).catch(() => null) ?? await desktopApi.playlistSnapshot(uri);
  return { name: snapshot.name, tracks: snapshot.tracks };
}

export function shuffled<T>(items: T[], random = Math.random): T[] {
  const mixed = [...items];
  for (let index = mixed.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [mixed[index], mixed[other]] = [mixed[other]!, mixed[index]!];
  }
  return mixed;
}
