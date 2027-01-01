import type { EntitySummary, PlaylistDetails } from "@luft/protocol-types";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { prefetchCover } from "../../components/coverQuery";
import { desktopApi } from "../../services/desktopApi";
import { usePlayerStore } from "../../stores/playerStore";
import { withoutDeadTracks } from "../entities/deadTrack";
import { canonicalPlaylistUri, readyPlaylistTracks } from "../entities/playlistSnapshot";
import { usePlaylistUsage } from "../home/usePlaylistUsage";
import { useLikedLibrary, usePlaylistLibrary } from "../library/libraryQueries";
import { isPlaybackClockLive } from "../playback/playbackClock";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { fillLibraryCovers, snapshotCover, withCovers } from "./libraryCovers";
import { snapshotLoader, warmPlaylists, warmupOrder, type WarmupProgress } from "./libraryWarmup";
import { warmLikedPages } from "./likedWarmup";
import { closeOpenPlaylist, markSetupDone, markSetupRunning, readOpenPlaylists, readSetupMark, writeOpenPlaylists } from "./setupMemory";
import { coverQueue, firstSongCovers } from "./songCovers";
import { pause, until } from "./waiting";

const SETUP_PLAYLISTS = 25;
const SETUP_CAP_MS = 45_000;
// as many as the last step offers
const FIRST_SONGS = 4;
const BACKGROUND_PLAYLISTS = 40;
const BACKGROUND_DELAY_MS = 15_000;
const WHOLE_LIBRARY_WAIT_MS = 10_000;
const OFFLINE_WAIT_MS = 30_000;
const SONG_WAIT_MS = 15_000;

export type SetupPhase = "idle" | "library" | "playlists" | "done";

interface SetupState {
  visible: boolean;
  /** Known whether this account gets the setup (first run) or a quiet refresh. */
  decided: boolean;
  phase: SetupPhase;
  progress: WarmupProgress;
  prepared: EntitySummary[];
  failed: number;
}

const IDLE: SetupState = { visible: false, decided: false, phase: "idle", progress: { done: 0, total: 0 }, prepared: [], failed: 0 };

function songLoading() {
  const { playback, transportPending } = usePlayerStore.getState();
  return transportPending.count > 0 || Boolean(playback?.isPlaying && !isPlaybackClockLive(playback.clockReady));
}

function subscribeNetwork(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

/**
 * Prepares the library so playlists open and play without waiting. A new
 * account on this PC gets the setup screen; known ones are refreshed in the
 * background. Switching accounts starts over for the new one.
 */
export function useLibraryWarmup() {
  const client = useQueryClient();
  const { localReady, localPhase, username } = usePlaybackEngine();
  const network = useSyncExternalStore(subscribeNetwork, () => window.navigator.onLine);
  // a dropped connection has no username, but its still the same account
  const lastAccount = useRef<string | undefined>(undefined);
  if (localReady) lastAccount.current = username ?? lastAccount.current;
  else if (localPhase === "needsLogin" || localPhase === "noPremium") lastAccount.current = undefined;
  const account = lastAccount.current;
  const library = usePlaylistLibrary(Boolean(account));
  const liked = useLikedLibrary();
  const usage = usePlaylistUsage(Boolean(account));
  const [state, setState] = useState<SetupState>(IDLE);
  const endSetup = useRef<((skipped: boolean) => void) | undefined>(undefined);
  // Decided at the start, before this run fills the cache: had this PC seen the library before?
  const hadStoredLibrary = useRef<boolean | undefined>(undefined);
  if (hadStoredLibrary.current === undefined && library.cache.isFetched) {
    hadStoredLibrary.current = Boolean(library.cache.data?.items.length);
  }
  const cacheKnown = hadStoredLibrary.current !== undefined;
  const offline = !localReady || !network;

  const now = {
    offline,
    items: library.view.data?.items,
    usage: usage.data,
    ready: Boolean(library.view.data?.items) && !library.remote.isLoading && !usage.isPending,
    whole: library.remote.isSuccess && !library.remote.hasNextPage,
    moreLiked: liked.view.data?.hasMore !== false,
  };
  const live = useRef(now);
  live.current = now;
  const watchers = useRef(new Set<() => void>());
  useEffect(() => { watchers.current.forEach((check) => check()); });

  useEffect(() => {
    if (!account || !cacheKnown) return;
    const controller = new AbortController();
    const { signal } = controller;
    const mark = readSetupMark(account);
    const firstRun = mark === "running" || (mark === "none" && !hadStoredLibrary.current);
    let quiet = !firstRun;
    let picked = false;
    const patch = (next: Partial<SetupState>) => { if (!signal.aborted) setState((current) => ({ ...current, ...next })); };
    const watch = (check: () => void) => {
      watchers.current.add(check);
      return () => { watchers.current.delete(check); };
    };
    const clear = async () => {
      await until(() => !live.current.offline, watch, signal, OFFLINE_WAIT_MS);
      await until(() => !songLoading(), usePlayerStore.subscribe, signal, SONG_WAIT_MS);
    };
    const end = (skipped: boolean) => {
      window.clearTimeout(cap);
      quiet = true;
      if (picked || skipped) markSetupDone(account);
      patch({ visible: false });
    };
    const cap = firstRun ? window.setTimeout(() => end(false), SETUP_CAP_MS) : undefined;
    endSetup.current = end;

    const loadCovers = coverQueue({ load: (url) => prefetchCover(client, url, "tiny"), clear, signal });
    const libraryCovers = new Map<string, string>();
    const firstSongs = new Map<string, string>();
    const onReady = (playlist: EntitySummary, snapshot: PlaylistDetails, fresh: boolean) => {
      closeOpenPlaylist(account, playlist.uri);
      const first = firstRun && withoutDeadTracks(readyPlaylistTracks(snapshot.tracks))[0];
      if (first) firstSongs.set(playlist.uri, first.uri);
      if (fresh || firstRun) loadCovers(firstSongCovers(playlist.uri, snapshot));
      const cover = snapshotCover(snapshot);
      if (cover) libraryCovers.set(canonicalPlaylistUri(playlist.uri), cover);
      fillLibraryCovers(client, libraryCovers);
      setState((current) => {
        const prepared = withCovers(current.prepared, libraryCovers);
        return prepared === current.prepared ? current : { ...current, prepared };
      });
    };
    const shared = {
      signal, clear, onReady,
      quiet: () => quiet,
      offline: () => live.current.offline,
      loader: snapshotLoader((uri, snapshot) => {
        if (!signal.aborted) client.setQueryData(["playlist-snapshot-cache", canonicalPlaylistUri(uri)], snapshot);
      }),
    };

    const setUp = async (): Promise<EntitySummary[]> => {
      markSetupRunning(account);
      patch({ visible: true, decided: true, phase: "library" });
      await until(() => live.current.ready, watch, signal);
      if (signal.aborted) return [];
      const prepared = warmupOrder(live.current.items ?? [], live.current.usage ?? [], SETUP_PLAYLISTS);
      picked = true;
      writeOpenPlaylists(account, prepared.map((playlist) => playlist.uri));
      patch({ phase: "playlists", prepared });
      await warmPlaylists(prepared, {
        ...shared,
        onProgress: ({ failed, settled, ...progress }) => {
          patch({ progress, failed });
          if (settled && !quiet) end(false);
        },
      });
      if (signal.aborted) return [];
      end(false);
      patch({ phase: "done" });
      const songs = prepared.slice(0, FIRST_SONGS).flatMap((playlist) => firstSongs.get(playlist.uri) ?? []);
      if (songs.length && !usePlayerStore.getState().playback?.isPlaying) void desktopApi.warmAudio(songs).catch(() => undefined);
      return prepared;
    };

    const run = async () => {
      let handled: EntitySummary[] = [];
      if (firstRun) {
        handled = await setUp();
      } else {
        if (mark === "none") markSetupDone(account);
        patch({ decided: true });
        await pause(BACKGROUND_DELAY_MS, signal);
        await until(() => live.current.ready, watch, signal);
        patch({ phase: "playlists" });
      }
      await until(() => live.current.whole, watch, signal, WHOLE_LIBRARY_WAIT_MS);
      if (signal.aborted) return;
      const seen = new Set(handled.map((playlist) => playlist.uri));
      const owed = new Set(readOpenPlaylists(account));
      const isOwed = (playlist: EntitySummary) => owed.has(canonicalPlaylistUri(playlist.uri));
      const rest = warmupOrder(live.current.items ?? [], live.current.usage ?? [], Infinity).filter((playlist) => !seen.has(playlist.uri));
      await warmPlaylists([...rest.filter(isOwed), ...rest.filter((playlist) => !isOwed(playlist))], { ...shared, limit: BACKGROUND_PLAYLISTS });
      if (live.current.moreLiked) await warmLikedPages({ signal, clear });
      patch({ phase: "done" });
    };
    void run();
    return () => {
      controller.abort();
      window.clearTimeout(cap);
      endSetup.current = undefined;
      setState(IDLE);
    };
  }, [account, cacheKnown, client]);

  /** Skipping keeps preparing in the background; only the screen goes. */
  const skip = () => endSetup.current?.(true);
  return { ...state, offline: state.visible && offline, skip };
}
