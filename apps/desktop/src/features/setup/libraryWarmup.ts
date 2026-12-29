import type { EntitySummary, PlaylistDetails } from "@luft/protocol-types";
import type { PlaylistUsage } from "../../types/tauri";
import { desktopApi } from "../../services/desktopApi";
import { canonicalPlaylistUri, playlistPlaceholderCount } from "../entities/playlistSnapshot";
import { pause, within } from "./waiting";

/** How far setting up got; shown on the setup screen. */
export interface WarmupProgress { done: number; total: number; current?: string | undefined }

const MAX_PASSES = 12;
const MAX_VISITS = 12;
const MAX_TRIES = 3;
// timed out calls keep running in rust
const MAX_CALLS = 2;
const RETRY_MS = [5_000, 15_000, 40_000, 120_000];
const PACE = {
  setup: { budgetMs: 8_000, pauseMs: 250, storedMs: 0 },
  quiet: { budgetMs: 20_000, pauseMs: 1_500, storedMs: 100 },
};

const known = (snapshot: PlaylistDetails | undefined) =>
  snapshot ? snapshot.tracks.length - playlistPlaceholderCount(snapshot) : 0;
const loaded = (snapshot: PlaylistDetails) => !snapshot.hasMore && snapshot.tracks.length >= (snapshot.total ?? 0);
const complete = (snapshot: PlaylistDetails) => loaded(snapshot) && known(snapshot) === snapshot.tracks.length;

/** Every song is there; a few Spotify has no details for may stay open. */
export function playlistReady(snapshot: PlaylistDetails): boolean {
  const total = snapshot.tracks.length;
  const missing = total - known(snapshot);
  if (!loaded(snapshot) || (total > 0 && missing === total)) return false;
  return missing < 5 || missing <= total / 10;
}

/**
 * The playlists worth having ready: most played first, then the rest of the
 * library in its own order. Liked songs have their own path and are left out.
 */
export function warmupOrder(library: EntitySummary[], usage: PlaylistUsage[], limit: number): EntitySummary[] {
  const byUri = new Map(library.map((entry) => [canonicalPlaylistUri(entry.uri), entry]));
  const ordered: EntitySummary[] = [];
  const seen = new Set<string>();
  const add = (uri: string) => {
    const canonical = canonicalPlaylistUri(uri);
    const entry = byUri.get(canonical);
    if (!entry || seen.has(canonical) || canonical.includes(":collection")) return;
    seen.add(canonical);
    ordered.push(entry);
  };
  [...usage].sort((a, b) => b.playCount - a.playCount || b.lastPlayedAt - a.lastPlayedAt).forEach((entry) => add(entry.playlistUri));
  library.forEach((entry) => add(entry.uri));
  return ordered.slice(0, limit);
}

export interface WarmupState extends WarmupProgress {
  failed: number;
  /** everything open was tried twice */
  settled: boolean;
}

export function snapshotLoader(onSnapshot: (uri: string, snapshot: PlaylistDetails) => void) {
  const running = new Map<string, Promise<PlaylistDetails | undefined>>();
  return {
    room: async () => {
      while (running.size >= MAX_CALLS) await Promise.race(running.values());
    },
    load: (uri: string) => {
      const call = running.get(uri) ?? desktopApi.playlistSnapshot(uri)
        .then((snapshot) => { onSnapshot(uri, snapshot); return snapshot; })
        .catch(() => undefined)
        .finally(() => running.delete(uri));
      running.set(uri, call);
      return call;
    },
  };
}

type Visit = { state: "ready"; snapshot: PlaylistDetails; fresh: boolean } | { state: "open"; songs: number };

async function visit(uri: string, load: (uri: string) => Promise<PlaylistDetails | undefined>, budgetMs: number, signal: AbortSignal): Promise<Visit> {
  const deadline = Date.now() + budgetMs;
  let last = await desktopApi.cachedPlaylistSnapshot(uri).catch(() => null) ?? undefined;
  // opening it refreshes anyway
  if (last && playlistReady(last)) return { state: "ready", snapshot: last, fresh: false };
  for (let pass = 0; pass < MAX_PASSES && !signal.aborted; pass += 1) {
    const left = deadline - Date.now();
    const next = left > 0 ? await within(load(uri), left) : undefined;
    if (!next) break;
    const gained = known(next) > known(last);
    last = next;
    if (complete(next) || !gained) break;
  }
  if (last && playlistReady(last)) return { state: "ready", snapshot: last, fresh: true };
  return { state: "open", songs: known(last) };
}

export async function warmPlaylists(playlists: EntitySummary[], options: {
  signal: AbortSignal;
  loader: ReturnType<typeof snapshotLoader>;
  quiet: () => boolean;
  offline: () => boolean;
  /** resolves when online and no song is starting */
  clear: () => Promise<void>;
  /** only counts fresh ones */
  limit?: number;
  onReady?: (playlist: EntitySummary, snapshot: PlaylistDetails, fresh: boolean) => void;
  onProgress?: (state: WarmupState) => void;
}): Promise<void> {
  const { signal, loader } = options;
  let open = playlists.map((playlist) => ({ playlist, visits: 0, tries: 0, songs: 0, dueAt: 0 }));
  let gaveUp = 0;
  let done = 0;
  let fresh = 0;
  let stuckInRow = 0;
  let holdUntil = 0;
  let current: string | undefined;
  const report = () => options.onProgress?.({
    done, total: playlists.length, current: open.length > 0 ? current : undefined,
    failed: gaveUp + open.filter((entry) => entry.tries > 0).length,
    settled: open.every((entry) => entry.visits >= 2),
  });

  report();
  while (open.length > 0 && fresh < (options.limit ?? Infinity)) {
    const dueAt = Math.max(holdUntil, open.reduce((first, entry) => Math.min(first, entry.dueAt), Infinity));
    await pause(dueAt - Date.now(), signal);
    await options.clear();
    await loader.room();
    if (signal.aborted) return;
    const entry = open.find((candidate) => candidate.dueAt <= Date.now()) ?? open[0]!;
    current = entry.playlist.name;
    report();
    const pace = PACE[options.quiet() ? "quiet" : "setup"];
    const result = await visit(entry.playlist.uri, loader.load, pace.budgetMs, signal);
    if (signal.aborted) return;
    open = open.filter((candidate) => candidate !== entry);
    if (result.state === "ready") {
      done += 1;
      stuckInRow = 0;
      if (result.fresh) fresh += 1;
      options.onReady?.(entry.playlist, result.snapshot, result.fresh);
    } else if (options.offline()) {
      open.push(entry);
    } else {
      // slow calls finish between two visits
      const moved = result.songs > entry.songs;
      entry.songs = Math.max(entry.songs, result.songs);
      entry.visits += 1;
      if (moved && entry.visits < MAX_VISITS) {
        stuckInRow = 0;
      } else {
        entry.tries += 1;
        stuckInRow += 1;
        entry.dueAt = Date.now() + retryMs(entry.tries);
        if (stuckInRow >= 3) holdUntil = Date.now() + retryMs(stuckInRow - 2);
      }
      if (entry.tries < MAX_TRIES) open.push(entry);
      else gaveUp += 1;
    }
    report();
    await pause(result.state === "ready" && !result.fresh ? pace.storedMs : pace.pauseMs, signal);
  }
}

const retryMs = (round: number) => RETRY_MS[Math.min(round, RETRY_MS.length) - 1]!;
