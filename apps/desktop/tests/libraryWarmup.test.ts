import type { MediaItem, PlaylistDetails } from "@luft/protocol-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playlistReady, snapshotLoader, warmPlaylists, warmupOrder, type WarmupState } from "../src/features/setup/libraryWarmup";
import { desktopApi } from "../src/services/desktopApi";

const entry = (id: string) => ({ uri: `spotify:playlist:${id}`, name: id });

describe("warmupOrder", () => {
  it("prepares the most played playlists first, then the library order, without liked songs", () => {
    const library = [entry("a"), entry("b"), entry("c"), entry("d")];
    const usage = [
      { playlistUri: "spotify:playlist:c", playCount: 9, lastPlayedAt: 1 },
      { playlistUri: "spotify:user:x:collection", playCount: 50, lastPlayedAt: 2 },
      { playlistUri: "spotify:playlist:gone", playCount: 7, lastPlayedAt: 3 },
      { playlistUri: "spotify:playlist:b", playCount: 9, lastPlayedAt: 5 },
    ];
    expect(warmupOrder(library, usage, 3).map((item) => item.name)).toEqual(["b", "c", "a"]);
  });
});

const snapshot = (uri: string, songs: number, options: { missing?: number; total?: number } = {}): PlaylistDetails => {
  const total = options.total ?? songs;
  const tracks = Array.from({ length: songs }, (_, index) => ({
    uri: `spotify:track:${uri}-${index}`,
    title: index < (options.missing ?? 0) ? "Titel wird geladen" : `Song ${index}`,
    creators: [],
  })) as unknown as MediaItem[];
  return { uri, name: uri, tracks, offset: 0, limit: 100, total, hasMore: songs < total };
};

describe("playlistReady", () => {
  it("accepts a few missing songs, but not a list of placeholders", () => {
    expect(playlistReady(snapshot("a", 100, { missing: 4 }))).toBe(true);
    expect(playlistReady(snapshot("a", 100, { missing: 11 }))).toBe(false);
    expect(playlistReady(snapshot("a", 3, { missing: 3 }))).toBe(false);
    expect(playlistReady(snapshot("a", 50, { total: 80 }))).toBe(false);
    expect(playlistReady(snapshot("a", 0))).toBe(true);
  });
});

describe("warmPlaylists", () => {
  let stored: Map<string, PlaylistDetails>;

  beforeEach(() => {
    vi.useFakeTimers();
    stored = new Map();
    vi.spyOn(desktopApi, "cachedPlaylistSnapshot").mockImplementation(async (uri) => stored.get(uri) ?? null);
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  const start = (ids: string[], options: { limit?: number; offline?: () => boolean; clear?: () => Promise<void> } = {}) => {
    const states: WarmupState[] = [];
    const ready: string[] = [];
    const controller = new AbortController();
    let finished = false;
    const run = warmPlaylists(ids.map(entry), {
      signal: controller.signal,
      loader: snapshotLoader((uri, details) => { stored.set(uri, details); }),
      quiet: () => false,
      offline: options.offline ?? (() => false),
      clear: options.clear ?? (async () => undefined),
      ...(options.limit === undefined ? {} : { limit: options.limit }),
      onReady: (playlist) => ready.push(playlist.name),
      onProgress: (state) => states.push(state),
    }).then(() => { finished = true; });
    return { states, ready, controller, run, finished: () => finished };
  };

  it("does not count a failed playlist and tries it again after the others", async () => {
    let broken = true;
    const load = vi.spyOn(desktopApi, "playlistSnapshot").mockImplementation(async (uri) => {
      if (uri.endsWith(":a") && broken) throw new Error("429");
      return snapshot(uri, 10);
    });
    const run = start(["a", "b"]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run.states.at(-1)).toMatchObject({ done: 1, total: 2, failed: 1, settled: false });
    broken = false;
    await vi.advanceTimersByTimeAsync(5_000);
    await run.run;
    expect(run.ready).toEqual(["b", "a"]);
    expect(run.states.at(-1)).toMatchObject({ done: 2, failed: 0, settled: true });
    expect(run.states.map((state) => state.done)).toEqual([...run.states.map((state) => state.done)].sort());
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("gives up on a broken playlist after three tries", async () => {
    const load = vi.spyOn(desktopApi, "playlistSnapshot").mockRejectedValue(new Error("gone"));
    const run = start(["a"]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(run.finished()).toBe(true);
    expect(load).toHaveBeenCalledTimes(3);
    expect(run.states.at(-1)).toMatchObject({ done: 0, total: 1, failed: 1 });
  });

  it("moves on after the time budget and never asks twice for the same hanging playlist", async () => {
    let answer: (details: PlaylistDetails) => void = () => undefined;
    const load = vi.spyOn(desktopApi, "playlistSnapshot").mockImplementation((uri) => uri.endsWith(":a")
      ? new Promise((resolve) => { answer = resolve; })
      : Promise.resolve(snapshot(uri, 5)));
    const run = start(["a", "b"]);
    await vi.advanceTimersByTimeAsync(9_000);
    expect(run.ready).toEqual(["b"]);
    await vi.advanceTimersByTimeAsync(5_000);
    answer(snapshot("spotify:playlist:a", 5));
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run.ready).toEqual(["b", "a"]);
    expect(load.mock.calls.filter(([uri]) => uri.endsWith(":a"))).toHaveLength(1);
  });

  it("does not give up on a large playlist whose calls outlast the budget", async () => {
    let songs = 0;
    vi.spyOn(desktopApi, "playlistSnapshot").mockImplementation((uri) => new Promise((resolve) => {
      window.setTimeout(() => resolve(snapshot(uri, songs += 400, { total: 2_400 })), 9_000);
    }));
    const run = start(["a"]);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(run.ready).toEqual(["a"]);
  });

  it("keeps the name of the current playlist until the next one starts", async () => {
    vi.spyOn(desktopApi, "playlistSnapshot").mockImplementation(async (uri) => snapshot(uri, 5));
    const run = start(["a", "b"]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run.states.map((state) => state.current)).toEqual([undefined, "a", "a", "b", undefined]);
  });

  it("keeps filling a large playlist while songs arrive", async () => {
    let songs = 0;
    const load = vi.spyOn(desktopApi, "playlistSnapshot").mockImplementation(async (uri) => snapshot(uri, songs += 1_000, { total: 8_000 }));
    const run = start(["a"]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run.ready).toEqual(["a"]);
    expect(load).toHaveBeenCalledTimes(8);
  });

  it("sorts out stored playlists before the limit counts, and reloads placeholder copies", async () => {
    stored.set("spotify:playlist:a", snapshot("a", 10));
    stored.set("spotify:playlist:b", snapshot("b", 10, { missing: 10 }));
    const load = vi.spyOn(desktopApi, "playlistSnapshot").mockImplementation(async (uri) => snapshot(uri, 10));
    const run = start(["a", "b", "c", "d"], { limit: 2 });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(run.finished()).toBe(true);
    expect(load.mock.calls.map(([uri]) => uri.slice(-1))).toEqual(["b", "c"]);
  });

  it("does not use up tries while the connection is gone, and stops on abort", async () => {
    let offline = true;
    const load = vi.spyOn(desktopApi, "playlistSnapshot").mockImplementation(async (uri) => {
      if (offline) throw new Error("offline");
      return snapshot(uri, 10);
    });
    const run = start(["a"], { offline: () => offline });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(load.mock.calls.length).toBeGreaterThan(3);
    expect(run.states.at(-1)).toMatchObject({ failed: 0, done: 0 });
    offline = false;
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run.ready).toEqual(["a"]);

    offline = true;
    const second = start(["b"], { offline: () => offline });
    await vi.advanceTimersByTimeAsync(300);
    second.controller.abort();
    await second.run;
    const calls = load.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(load).toHaveBeenCalledTimes(calls);
  });
});
