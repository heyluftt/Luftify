import { expect, it, vi } from "vitest";
import { discoverySources } from "../src/features/discovery/discoverySources";
import { desktopApi } from "../src/services/desktopApi";

vi.mock("../src/services/desktopApi", () => ({ desktopApi: { search: vi.fn(), playlist: vi.fn(), radioTracks: vi.fn() } }));
const track = (name: string) => ({
  uri: "spotify:track:" + name, title: name, source: "spotify" as const,
  itemType: "track" as const, creators: [{ name }], playable: true, explicit: false,
});

it("asks for a radio once and survives one that fails", async () => {
  vi.mocked(desktopApi.radioTracks).mockResolvedValueOnce([track("a")]).mockRejectedValueOnce(new Error("weg"));
  const sources = discoverySources(new AbortController().signal);
  expect(await sources.radio("one")).toHaveLength(1);
  expect(await sources.radio("one")).toHaveLength(1);
  expect(await sources.radio("two")).toEqual([]);
  expect(desktopApi.radioTracks).toHaveBeenCalledTimes(2);
});

it("only takes playlists the artist is really in", async () => {
  vi.mocked(desktopApi.search).mockResolvedValue({ playlists: [{ uri: "fits" }, { uri: "other" }] } as Awaited<ReturnType<typeof desktopApi.search>>);
  vi.mocked(desktopApi.playlist).mockImplementation(async (uri) => ({
    tracks: uri === "fits" ? [track("Seed"), track("New")] : [track("Unrelated")],
  } as Awaited<ReturnType<typeof desktopApi.playlist>>));
  const found = await discoverySources(new AbortController().signal).search({ creator: { name: "seed" } });
  expect(found.map(({ track }) => track.title)).toEqual(["Seed", "New"]);
});

it("stops when cancelled", async () => {
  const controller = new AbortController();
  controller.abort();
  await expect(discoverySources(controller.signal).radio("one")).rejects.toThrow("Cancelled");
});
