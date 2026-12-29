import type { PlaylistDetails } from "@luft/protocol-types";
import { canonicalPlaylistUri, readyPlaylistTracks } from "../entities/playlistSnapshot";
import { readPlaylistSort, sortPlaylistTracks } from "../library/playlistSorting";
import { collectSnapshotCoverUrls } from "../prefetch/prefetchTargets";
import { within } from "./waiting";

const COVERS_PER_PLAYLIST = 20;
const PARALLEL = 3;
const COVER_LIMIT_MS = 15_000;

// same order as the rows
export function firstSongCovers(uri: string, snapshot: PlaylistDetails): string[] {
  const rows = sortPlaylistTracks(readyPlaylistTracks(snapshot.tracks), readPlaylistSort(canonicalPlaylistUri(uri)));
  return collectSnapshotCoverUrls(rows, COVERS_PER_PLAYLIST);
}

export function coverQueue(options: {
  load: (url: string) => Promise<unknown>;
  clear: () => Promise<void>;
  signal: AbortSignal;
}) {
  const seen = new Set<string>();
  const waiting: string[] = [];
  let active = 0;
  const next = () => {
    while (active < PARALLEL && waiting.length > 0 && !options.signal.aborted) {
      const url = waiting.shift()!;
      active += 1;
      void options.clear()
        .then(() => options.signal.aborted ? undefined : within(options.load(url), COVER_LIMIT_MS))
        .finally(() => { active -= 1; next(); });
    }
  };
  return (urls: string[]) => {
    for (const url of urls) {
      if (seen.has(url)) continue;
      seen.add(url);
      waiting.push(url);
    }
    next();
  };
}
