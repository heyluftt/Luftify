import { describe, expect, it, vi } from "vitest";
import type { MediaItem } from "@luft/protocol-types";
import { rankDiscovery, type KnownMusic } from "../src/features/discovery/discoveryRanking";
import { readDiscoveryLibrary } from "../src/features/discovery/discoveryLibrary";
import { desktopApi } from "../src/services/desktopApi";

vi.mock("../src/services/desktopApi", () => ({ desktopApi: {
  search: vi.fn(), playlist: vi.fn(),
  cachedLikedTracks: vi.fn(), cachedPlaylists: vi.fn(), cachedPlaylistSnapshot: vi.fn(),
} }));
const track = (id: string, name: string): MediaItem => ({
  uri: `spotify:track:${id}`, title: id, source: "spotify", itemType: "track",
  creators: [{ name }], playable: true, explicit: false,
});
const profile: KnownMusic = { artists: [{ name: "Known", uri: "spotify:artist:known" }], heardArtists: new Set() };
const candidate = (id: string, name: string, source = "playlist") => ({ track: track(id, name), source, weight: 2 });

describe("discovery ranking", () => {
  it("uses cached discovery playlists but excludes owned and liked tracks without remote reads", async () => {
    vi.resetAllMocks();
    vi.mocked(desktopApi.cachedLikedTracks).mockResolvedValue({ items: [track("liked", "Known")] } as Awaited<ReturnType<typeof desktopApi.cachedLikedTracks>>);
    vi.mocked(desktopApi.cachedPlaylists).mockResolvedValue({ items: [
      { uri: "mine", name: "Release Radar", canModify: true },
      { uri: "weekly", name: "Discover Weekly", canModify: false },
      { uri: "repeat", name: "On Repeat", canModify: false },
    ] } as Awaited<ReturnType<typeof desktopApi.cachedPlaylists>>);
    vi.mocked(desktopApi.cachedPlaylistSnapshot).mockImplementation(async (uri) => ({
      tracks: [track(uri === "mine" ? "owned" : "new", "Artist")],
    } as Awaited<ReturnType<typeof desktopApi.cachedPlaylistSnapshot>>));
    const result = await readDiscoveryLibrary(new AbortController().signal);
    expect([...result.excluded]).toEqual(["spotify:track:liked", "spotify:track:owned"]);
    expect(result.candidates.map(({ track }) => track.uri)).toEqual(["spotify:track:new"]);
    expect(desktopApi.cachedPlaylistSnapshot).toHaveBeenCalledTimes(2);
    expect(desktopApi.playlist).not.toHaveBeenCalled();
    expect(desktopApi.search).not.toHaveBeenCalled();
  });
  it("merges duplicate sources and caps each artist", () => {
    const picks = rankDiscovery([
      candidate("a", "Fresh"), candidate("a", "Fresh"),
      candidate("b", "Fresh"), candidate("c", "Fresh"), candidate("d", "Other"),
    ], profile, new Set(), () => 0);
    expect(picks.filter((pick) => pick.track.creators[0]?.name === "Fresh")).toHaveLength(2);
    expect(picks.find((pick) => pick.track.uri === "spotify:track:a")?.sources).toBe(1);
  });
  it("prioritizes new artists and recognizes a familiar name without its URI", () => {
    const picks = rankDiscovery([candidate("familiar", "Known"), candidate("new", "Fresh")], profile);
    expect(picks.map((pick) => pick.novel)).toEqual([true, false]);
  });
  it("shares artist limits across URI and name-only metadata and spaces artists out", () => {
    const first = candidate("a", "Fresh");
    first.track.creators[0]!.uri = "spotify:artist:fresh";
    const picks = rankDiscovery([first, candidate("b", "Fresh"), candidate("c", "Fresh"),
      candidate("d", "Other")], profile, new Set(), () => 0);
    expect(picks.map((pick) => pick.track.title)).toEqual(["a", "d", "b"]);
  });
  it("downweights the previous mix without blacklisting unheard suggestions", () => {
    const previous = new Set(["spotify:track:a"]);
    const picks = rankDiscovery([candidate("a", "Fresh"), candidate("b", "Other")], profile, previous, () => 0);
    expect(picks.map((pick) => pick.track.title)).toEqual(["b", "a"]);
    expect(rankDiscovery([candidate("a", "Fresh")], profile, previous)).toHaveLength(1);
  });
  it("keeps recent mix tracks out when other unheard tracks can fill the mix", () => {
    const previous = new Set(["spotify:track:repeat"]);
    const picks = rankDiscovery([
      candidate("repeat", "Fresh"),
      ...Array.from({ length: 20 }, (_, index) => candidate(`n${index}`, `A${index}`)),
    ], profile, previous, () => 0);
    expect(picks.map((pick) => pick.track.uri)).not.toContain("spotify:track:repeat");
    expect(picks).toHaveLength(20);
  });
});

describe("discovery freshness regressions", () => {
  it("prefers a fresh track over repeating a suggestion to separate artists", () => {
    const previous = new Set(["spotify:track:repeat"]);
    const picks = rankDiscovery([
      { ...candidate("a1", "A"), weight: 20 },
      { ...candidate("a2", "A"), weight: 19 },
      candidate("repeat", "B"),
    ], profile, previous, () => 0);
    expect(picks.map(({ track }) => track.title)).toEqual(["a1", "a2", "repeat"]);
  });
  it("recognizes known artists with compatibility-normalized names", () => {
    const picks = rankDiscovery([candidate("familiar", "Ｋｎｏｗｎ")], profile, new Set(), () => 0);
    expect(picks[0]?.novel).toBe(false);
  });

});