import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const local = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("../src/features/miniplayer/useLocalMirror", () => ({ useLocalMirror: () => local.value }));
vi.mock("../src/services/desktopApi", () => ({ desktopApi: { sendLocalAction: vi.fn(async () => undefined) } }));

import { useListenRoomState } from "../src/features/listen-together/guestLock";
import type { ListenTogetherStatus } from "../src/features/listen-together/listenTogetherTypes";
import { useMiniSource } from "../src/features/miniplayer/useMiniSource";
import { desktopApi } from "../src/services/desktopApi";
import { resetPlayerStore, usePlayerStore } from "../src/stores/playerStore";

afterEach(() => {
  cleanup();
  local.value = null;
  useListenRoomState.setState({ status: undefined });
  resetPlayerStore();
});

function playSong() {
  usePlayerStore.getState().setConnection("online");
  usePlayerStore.getState().setPlayback({
    currentItem: { uri: "spotify:track:a", title: "A", creators: [{ name: "B" }], source: "spotify", itemType: "track", explicit: false, playable: true },
    isPlaying: true, positionMs: 0, durationMs: 200_000, volume: 1, isMuted: false, isSaved: false, shuffleEnabled: false, repeatMode: "off", updatedAt: "2027-01-01T00:00:00.000Z",
  });
}

it("steers the local file instead of Spotify", () => {
  playSong();
  local.value = { title: "Datei", folder: "Musik", playing: true, positionMs: 0, durationMs: 1_000, volume: 1, canPrevious: false, canNext: true, receivedAt: 0 };
  const { result } = renderHook(useMiniSource);
  expect(result.current).toMatchObject({ kind: "local", title: "Datei", can: { previous: false, next: true } });
  act(() => result.current.act("playPause"));
  expect(desktopApi.sendLocalAction).toHaveBeenCalledWith({ type: "playPause" });
});

it("locks the buttons for a guest who may not steer the room", () => {
  playSong();
  useListenRoomState.setState({ status: { connection: "online", role: "guest", roomId: "r", hostConnected: true, canControl: false, queue: { revision: 1, current: { id: "c" }, items: [] } } as unknown as ListenTogetherStatus });
  const { result } = renderHook(useMiniSource);
  expect(result.current).toMatchObject({ kind: "room", can: { playPause: false, next: false, seek: false } });
});
