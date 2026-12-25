import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { MediaItem } from "@luft/protocol-types";
import { RoomCollectionRow, RoomSongRow } from "../src/features/listen-together/RoomPickRows";
import { RoomMusicPicker } from "../src/features/listen-together/RoomMusicPicker";
import { SharedQueuePanel } from "../src/features/listen-together/SharedQueuePanel";
import { roomSelectionIntent } from "../src/features/listen-together/roomSelectionIntent";
import type { ListenTogetherStatus } from "../src/features/listen-together/listenTogetherTypes";
import { desktopApi } from "../src/services/desktopApi";
import { t } from "../src/i18n";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const item: MediaItem = { uri: "spotify:track:0000000000000000000001", source: "spotify", itemType: "track", title: "Found song", creators: [], explicit: false, playable: true };
const room: ListenTogetherStatus = {
  connection: "online", serverUrl: "", role: "host", roomId: "room", hostConnected: true,
  participants: [], control: "hostOnly", revision: 2, driftMs: 0, reconnectAttempts: 0,
  queue: { revision: 4, current: null, items: [{ id: "occurrence", track: { provider: "spotify", uri: item.uri, title: item.title } }] },
};
function show(element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(element, { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}

it("a found song queues or plays at once, and still plays when the queue is full", () => {
  const onPlay = vi.fn(), onAdd = vi.fn();
  const props = { item, disabled: false, full: false, steer: true, onPlay, onAdd };
  const now = t("listen.selection.nowName", { name: item.title });
  const queue = t("listen.picker.queueName", { name: item.title });
  const view = show(<ul><RoomSongRow {...props} /></ul>);
  fireEvent.click(screen.getByRole("button", { name: now }));
  expect(onPlay).toHaveBeenCalledWith(expect.objectContaining({ uri: item.uri }));
  expect(onAdd).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: queue }));
  expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ uri: item.uri }));
  view.rerender(<ul><RoomSongRow {...props} full /></ul>);
  expect(screen.getByRole("button", { name: now })).toBeEnabled();
  expect(screen.getByRole("button", { name: queue })).toBeDisabled();
  view.rerender(<ul><RoomSongRow {...props} steer={false} /></ul>);
  expect(screen.queryByRole("button", { name: now })).not.toBeInTheDocument();
});

it("a playlist is put on by whoever steers and only queued by guests", () => {
  const onPick = vi.fn();
  const entity = { uri: "spotify:playlist:one", kind: "playlist" as const, name: "Road trip", creators: [] };
  const props = { entity, disabled: false, full: false, onPick };
  const view = show(<ul><RoomCollectionRow {...props} steer /></ul>);
  fireEvent.click(screen.getByRole("button", { name: t("listen.picker.playName", { name: "Road trip" }) }));
  expect(onPick).toHaveBeenLastCalledWith({ uri: entity.uri, name: "Road trip" }, true);
  fireEvent.click(screen.getByRole("button", { name: t("listen.picker.queueName", { name: "Road trip" }) }));
  expect(onPick).toHaveBeenLastCalledWith({ uri: entity.uri, name: "Road trip" }, false);
  view.rerender(<ul><RoomCollectionRow {...props} steer={false} /></ul>);
  expect(screen.queryByRole("button", { name: t("listen.picker.playName", { name: "Road trip" }) })).not.toBeInTheDocument();
});

it("plays a queued occurrence by ID and exposes steering only with permission", async () => {
  const send = vi.spyOn(desktopApi, "listenTogetherQueueEdit").mockResolvedValue();
  show(<SharedQueuePanel status={room} />);
  fireEvent.click(screen.getByRole("button", { name: t("listen.selection.nowName", { name: item.title }) }));
  await waitFor(() => expect(send).toHaveBeenCalledWith("room", { type: "playQueued", id: "occurrence" }));
  cleanup();
  show(<SharedQueuePanel status={{ ...room, role: "guest" }} />);
  expect(screen.queryByRole("button", { name: t("listen.selection.nowName", { name: item.title }) })).not.toBeInTheDocument();
  expect(roomSelectionIntent(undefined)).toBe("none");
  expect(roomSelectionIntent(room)).toBe("now");
  expect(roomSelectionIntent({ ...room, role: "guest" })).toBe("queue");
  expect(roomSelectionIntent({ ...room, role: "guest", canControl: true })).toBe("now");
  expect(roomSelectionIntent({ ...room, connection: "reconnecting" })).toBe("offline");
});

it("shows a short shelf of your playlists, all of them on request, and filters as you type", async () => {
  vi.spyOn(desktopApi, "cachedPlaylists").mockResolvedValue({ items: Array.from({ length: 17 }, (_, index) => ({ uri: `spotify:playlist:${index}`, kind: "playlist", name: `Playlist ${String(index + 1).padStart(2, "0")}`, creators: [] })), total: 17, offset: 0, limit: 200 } as never);
  vi.spyOn(desktopApi, "search").mockResolvedValue({ tracks: [], albums: [], artists: [], playlists: [] } as never);
  show(<RoomMusicPicker status={room} disabled={false} onEdit={vi.fn()} />);
  await screen.findByText("Playlist 01");
  expect(screen.queryByText("Playlist 05")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: t("listen.picker.more", { n: 17 }) }));
  expect(screen.getByText("Playlist 17")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("textbox", { name: t("listen.picker.search") }), { target: { value: "17" } });
  await screen.findByText("Playlist 17");
  expect(screen.queryByText("Playlist 01")).not.toBeInTheDocument();
});
