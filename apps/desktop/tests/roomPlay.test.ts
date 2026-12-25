import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaItem } from "@luft/protocol-types";

const edits: { type: string; [key: string]: unknown }[] = [];
vi.mock("../src/services/desktopApi", () => ({
  desktopApi: { listenTogetherQueueEdit: vi.fn(async (_room: string, edit: never) => { edits.push(edit); }) },
}));

const { playListInRoom, replacedByNewList, roomPlayOrder, roomTakesList } = await import("../src/features/listen-together/roomPlay");
const { useListenRoomState } = await import("../src/features/listen-together/guestLock");

const item = (n: number, playable = true): MediaItem => ({
  uri: `spotify:track:${String(n).padStart(22, "0")}`, source: "spotify", itemType: "track", title: `Song ${n}`,
  creators: [{ name: "Artist" }], explicit: false, playable,
} as MediaItem);
const tracks = [item(1), item(2, false), item(3), item(4)];
const waiting = [
  { id: "wish", track: { provider: "spotify", uri: item(8).uri }, addedById: "guest" },
  { id: "old-1", track: { provider: "spotify", uri: item(9).uri }, addedById: "me", group: { id: "old", name: "Old" } },
  { id: "theirs", track: { provider: "spotify", uri: item(7).uri }, addedById: "guest", group: { id: "g", name: "Theirs" } },
];
const room = (extra: object = {}) => ({
  connection: "online", serverUrl: "", role: "host", roomId: "room", hostConnected: true, youId: "me",
  participants: [], control: "hostOnly", revision: 1, driftMs: 0, reconnectAttempts: 0,
  queue: { revision: 1, current: null, items: waiting }, ...extra,
}) as never;

describe("playing a list in a room", () => {
  beforeEach(() => { edits.length = 0; useListenRoomState.setState({ status: undefined }); });

  it("starts at the clicked song and keeps it first when mixed", () => {
    expect(roomPlayOrder(tracks, item(3).uri, false).map((entry) => entry.title)).toEqual(["Song 3", "Song 4"]);
    expect(roomPlayOrder(tracks, item(3).uri, true, () => 0).map((entry) => entry.title)).toEqual(["Song 3", "Song 4", "Song 1"]);
    expect(roomPlayOrder(tracks, undefined, false)).toHaveLength(3);
    expect(roomPlayOrder(tracks, item(2).uri, false)).toEqual([]);
  });

  it("replaces waiting playlists but never the wishes, and only your own where the room says so", () => {
    expect(replacedByNewList(room())).toEqual(["old-1", "theirs"]);
    expect(replacedByNewList(room({ role: "guest", canControl: true, queuePolicy: "ownSongs" }))).toEqual(["old-1"]);
  });

  it("takes whole lists only: a guest's click on one song stays a wish", () => {
    expect(roomTakesList("spotify:playlist:x", tracks)).toBe(false);
    useListenRoomState.setState({ status: room() });
    expect(roomTakesList("spotify:playlist:x", tracks)).toBe(true);
    expect(roomTakesList("spotify:playlist:x", tracks, item(3).uri)).toBe(true);
    expect(roomTakesList(item(1).uri, [item(1)])).toBe(false);
    useListenRoomState.setState({ status: room({ role: "guest" }) });
    expect(roomTakesList("spotify:playlist:x", tracks, item(3).uri)).toBe(false);
    expect(roomTakesList("spotify:playlist:x", tracks)).toBe(true);
  });

  it("plays the first song and lines the rest up as one block", async () => {
    useListenRoomState.setState({ status: room() });
    const result = await playListInRoom({ uri: "spotify:playlist:x", name: "Road trip", tracks, shuffle: false });
    expect(result).toEqual({ added: 3, skipped: 0 });
    expect(edits.map((edit) => edit.type)).toEqual(["playNow", "removeMany", "addMany"]);
    expect(edits[0]).toMatchObject({ track: { uri: item(1).uri } });
    expect(edits[1]).toMatchObject({ ids: ["old-1", "theirs"] });
    const block = edits[2] as unknown as { tracks: { uri: string }[]; next: boolean; group: { name: string } };
    expect(block.tracks.map((track) => track.uri)).toEqual([item(3).uri, item(4).uri]);
    expect(block.next).toBe(false);
    expect(block.group.name).toBe("Road trip");
  });

  it("only queues the block for a guest", async () => {
    useListenRoomState.setState({ status: room({ role: "guest" }) });
    await playListInRoom({ uri: "spotify:playlist:x", name: "Road trip", tracks, shuffle: false });
    expect(edits.map((edit) => edit.type)).toEqual(["addMany"]);
    expect((edits[0] as unknown as { tracks: unknown[] }).tracks).toHaveLength(3);
  });
});
