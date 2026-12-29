import type { MediaItem, PlaylistDetails } from "@luft/protocol-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { StrictMode, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { LIBRARY_SOURCE } from "../src/features/library/libraryQueries";
import { useLibraryWarmup } from "../src/features/setup/useLibraryWarmup";
import { desktopApi } from "../src/services/desktopApi";
import { usePlayerStore } from "../src/stores/playerStore";

vi.mock("@tauri-apps/api/event", () => ({ listen: () => Promise.resolve(() => undefined) }));
const engine = vi.hoisted(() => ({ localReady: true, username: "luft" as string | undefined }));
vi.mock("../src/features/playback/usePlaybackEngine", () => ({
  usePlaybackEngine: () => ({
    localReady: engine.localReady, engineReady: engine.localReady, mockMode: false, credentialsPresent: true,
    localPhase: engine.localReady ? "ready" : "connecting",
    ...(engine.localReady && engine.username ? { username: engine.username } : {}),
  }),
}));

const FLAG = "luftify.library-setup.v1.luft";
const OPEN = "luftify.library-setup.open.v1.luft";
const items = Array.from({ length: 30 }, (_, index) => ({ uri: `spotify:playlist:p${index}`, name: `P${index}` }));
const page = { items, offset: 0, limit: 50, total: 30, hasMore: false };
const cover = (id: string) => `https://i.scdn.co/image/ab67616d00001e02${id.padStart(24, "0")}`;
const details = (uri: string): PlaylistDetails => ({
  uri, name: uri, offset: 0, limit: 100, total: 30, hasMore: false,
  tracks: Array.from({ length: 30 }, (_, index) => ({ uri: `spotify:track:${index}`, title: `Song ${index}`, creators: [], coverUri: cover(`${index}`) })) as unknown as MediaItem[],
});

describe("useLibraryWarmup", () => {
  let client: QueryClient;
  let load: MockInstance<typeof desktopApi.playlistSnapshot>;

  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
    Object.assign(engine, { localReady: true, username: "luft" });
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.spyOn(desktopApi, "cachedPlaylists").mockResolvedValue(null);
    vi.spyOn(desktopApi, "cachedLikedTracks").mockResolvedValue(null);
    vi.spyOn(desktopApi, "cachedPlaylistSnapshot").mockResolvedValue(null);
    vi.spyOn(desktopApi, "playlists").mockResolvedValue(page);
    vi.spyOn(desktopApi, "likedTracks").mockImplementation(() => new Promise(() => undefined));
    vi.spyOn(desktopApi, "playlistUsage").mockResolvedValue([]);
    vi.spyOn(desktopApi, "coverData").mockResolvedValue("data:");
    load = vi.spyOn(desktopApi, "playlistSnapshot").mockImplementation(async (uri) => details(uri));
  });
  afterEach(() => {
    client.clear();
    usePlayerStore.setState({ transportPending: { count: 0 } });
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const mount = () => renderHook(() => useLibraryWarmup(), {
    wrapper: ({ children }: { children: ReactNode }) => <StrictMode><QueryClientProvider client={client}>{children}</QueryClientProvider></StrictMode>,
  });
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  it("prepares a new account without waiting for liked songs, then goes on quietly", async () => {
    const { result } = mount();
    await wait(100);
    expect(result.current).toMatchObject({ visible: true, decided: true, phase: "playlists", offline: false });
    expect(result.current.prepared).toHaveLength(25);
    expect(window.localStorage.getItem(FLAG)).toBe("running");
    await wait(10_000);
    expect(result.current).toMatchObject({ visible: false, phase: "done", failed: 0, progress: { done: 25, total: 25 } });
    expect(Number(window.localStorage.getItem(FLAG))).toBeGreaterThan(0);
    expect(window.localStorage.getItem(OPEN)).toBe("[]");
    expect(desktopApi.coverData).toHaveBeenCalledTimes(20);
    await wait(20_000);
    expect(load).toHaveBeenCalledTimes(30);
    expect(client.getQueryData<{ pages: typeof page[] }>(["library", "playlists", LIBRARY_SOURCE])?.pages[0]?.items[29])
      .toMatchObject({ coverUri: cover("0") });
    expect(result.current.prepared.every((playlist) => playlist.coverUri === cover("0"))).toBe(true);
  });

  it("opens the app after 45 s when Spotify hangs and remembers what is missing", async () => {
    load.mockImplementation(() => new Promise(() => undefined));
    const { result } = mount();
    await wait(44_000);
    expect(result.current.visible).toBe(true);
    await wait(2_000);
    expect(result.current).toMatchObject({ visible: false, progress: { done: 0, total: 25 } });
    expect(window.localStorage.getItem(FLAG)).not.toBe("running");
    expect(JSON.parse(window.localStorage.getItem(OPEN)!)).toHaveLength(25);
    expect(load.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it("shows the lost connection and continues by itself", async () => {
    const { result, rerender } = mount();
    await wait(600);
    const before = result.current.progress.done;
    engine.localReady = false;
    rerender();
    await wait(5_000);
    expect(result.current).toMatchObject({ visible: true, offline: true });
    const paused = result.current.progress.done;
    expect(paused).toBeLessThan(25);
    expect(paused).toBeGreaterThanOrEqual(before);
    engine.localReady = true;
    rerender();
    await wait(10_000);
    expect(result.current).toMatchObject({ visible: false, offline: false, progress: { done: 25 } });
  });

  it("continues an interrupted setup, but leaves users with a stored library alone", async () => {
    vi.mocked(desktopApi.cachedPlaylists).mockResolvedValue(page);
    window.localStorage.setItem(FLAG, "running");
    const interrupted = mount();
    await wait(100);
    expect(interrupted.result.current.visible).toBe(true);
    interrupted.unmount();
    load.mockClear();
    await wait(30_000);
    expect(load).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(FLAG)).toBe("running");

    window.localStorage.clear();
    client.clear();
    const known = mount();
    await wait(100);
    expect(known.result.current).toMatchObject({ visible: false, decided: true, prepared: [] });
    expect(window.localStorage.getItem(FLAG)).not.toBeNull();
    await wait(14_000);
    expect(load).not.toHaveBeenCalled();
    await wait(70_000);
    expect(load).toHaveBeenCalledTimes(30);
  });

  it("keeps preparing after a skip and lets a starting song go first", async () => {
    const { result } = mount();
    await wait(600);
    act(() => result.current.skip());
    expect(result.current.visible).toBe(false);
    expect(window.localStorage.getItem(FLAG)).not.toBe("running");
    act(() => usePlayerStore.setState({ transportPending: { count: 1 } }));
    await wait(2_000);
    const held = load.mock.calls.length;
    await wait(5_000);
    expect(load).toHaveBeenCalledTimes(held);
    act(() => usePlayerStore.setState({ transportPending: { count: 0 } }));
    await wait(60_000);
    expect(load).toHaveBeenCalledTimes(30);
  });
});
