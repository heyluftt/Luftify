import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/features/discovery/mixPersistence", () => ({ persistMixes: vi.fn().mockResolvedValue(undefined), loadMixes: vi.fn() }));
import { retainMixes, useMixLibrary, type SavedMix } from "../src/features/discovery/mixLibrary";

const mix = (id: number, pinned = false): SavedMix => ({
  id: String(id), createdAt: id, name: "", pinned,
  picks: [{ novel: true, sources: 1, track: {
    uri: `spotify:track:${id}`, title: `Track ${id}`, creators: [{ name: "Artist" }],
    source: "spotify", itemType: "track", playable: true, explicit: false,
  } }],
});

describe("local mix collection", () => {
  beforeEach(() => {
    localStorage.clear();
    useMixLibrary.setState({ mixes: [], storageError: false, ready: true });
  });
  it("replaces the oldest unpinned mix, protecting pinned favorites", () => {
    expect(retainMixes([mix(6), mix(5), mix(4), mix(3), mix(2), mix(1, true)])
      .map((entry) => entry.id)).toEqual(["6", "5", "4", "3", "1"]);
  });
  it("keeps five mixes and refuses the sixth", () => {
    const { keep } = useMixLibrary.getState();
    for (const id of [1, 2, 3, 4, 5]) expect(keep(mix(id))).toBe(true);
    expect(keep(mix(6))).toBe(false);
    expect(useMixLibrary.getState().mixes.every(({ pinned }) => pinned)).toBe(true);
  });
  it("persists edits and restores a removed mix", () => {
    const store = useMixLibrary.getState();
    store.keep(mix(1));
    store.keep(mix(2));
    store.rename("1", " Evening ");
    store.rename("1", "   ");
    expect(JSON.parse(localStorage.getItem("luft.discovery.library.v1")!)[1]).toMatchObject({ id: "1", name: "Evening", pinned: true });
    const removed = store.remove("1")!;
    expect(useMixLibrary.getState().mixes.map(({ id }) => id)).toEqual(["2"]);
    expect(store.restore(removed)).toBe(true);
    expect(useMixLibrary.getState().mixes.map(({ id }) => id)).toEqual(["2", "1"]);
  });
});
