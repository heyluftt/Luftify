import { describe, expect, it } from "vitest";
import type { PlaybackState } from "@luft/protocol-types";
import {
  buildCommandCatalog,
  groupPaletteItems,
  matchScore,
  moveSelection,
} from "../src/features/command-palette/commandPaletteModel";
import { paletteIntents } from "../src/features/command-palette/paletteIntents";
import { assemblePaletteItems } from "../src/features/command-palette/paletteItems";
import { artistScore, buildKnownMusic, songScore } from "../src/features/command-palette/knownMusic";
import { moveInGrid } from "../src/features/command-palette/paletteGrid";
import type { PaletteItem } from "../src/features/command-palette/paletteTypes";

const playback: PlaybackState = {
  currentItem: {
    uri: "spotify:track:1",
    source: "spotify",
    itemType: "track",
    title: "Airborne",
    creators: [{ name: "Atlas", uri: "spotify:artist:atlas" }],
    albumName: "Glass Cities",
    albumUri: "spotify:album:glass",
    durationMs: 180_000,
    explicit: false,
    playable: true,
  },
  isPlaying: true,
  positionMs: 12_000,
  durationMs: 180_000,
  volume: 0.7,
  isMuted: false,
  shuffleEnabled: false,
  repeatMode: "off",
  isSaved: false,
  contextUri: "spotify:playlist:night",
  updatedAt: new Date().toISOString(),
};

const catalog = (pathname = "/") => buildCommandCatalog({ pathname, connected: true, playback, soundEnabled: true });

const song: PaletteItem = {
  id: "tracks:spotify:track:nightcall",
  group: "songs",
  label: "Nightcall",
  keywords: [],
  icon: "track",
  action: { kind: "media", media: { kind: "entity", category: "albums", entry: { uri: "spotify:album:x", name: "Nightcall" } } },
};

function assemble(query: string, extra: Partial<Parameters<typeof assemblePaletteItems>[0]> = {}) {
  return assemblePaletteItems({
    query,
    catalog: catalog("/library"),
    recent: [],
    intents: [],
    suggested: [],
    library: [],
    spotify: [],
    boost: () => 0,
    ...extra,
  });
}

const track = (title: string, id: string) => ({ ...playback.currentItem!, uri: `spotify:track:${id}`, title, creators: [{ name: "Mira Kron", uri: "spotify:artist:mira" }] });

describe("command palette model", () => {
  it("lists playback, the current album and artist, but not the current page, when empty", () => {
    const items = assemble("");
    expect(items.some((item) => item.id === "play-toggle" && item.label === "Pausieren")).toBe(true);
    expect(items.some((item) => item.id === "open-album")).toBe(true);
    expect(items.some((item) => item.id === "open-artist" && item.label === "Zu Atlas")).toBe(true);
    expect(items.some((item) => item.id === "nav-library")).toBe(false);
    expect(items.some((item) => item.group === "appearance" || item.group === "sound")).toBe(false);
  });

  it("ranks label starts above keywords and understands initials", () => {
    expect(matchScore("näch", { label: "Nächster Titel", keywords: [] })).toBeGreaterThan(
      matchScore("skip", { label: "Nächster Titel", keywords: ["skip"] }),
    );
    expect(matchScore("nt", { label: "Nächster Titel", keywords: [] })).toBeGreaterThan(0);
    expect(matchScore("xyz", { label: "Nächster Titel", keywords: [] })).toBe(0);
    expect(matchScore("theme hell", { label: "Theme: Hell", keywords: [] })).toBeGreaterThanOrEqual(80);
  });

  it("puts a well-named command first, music before weak matches and search last", () => {
    const items = assemble("theme atelier", { spotify: [song] });
    expect(items[0]?.id).toBe("theme:atelier");
    expect(items.at(-1)?.action.kind).toBe("search");
    expect(items.some((item) => item.id === "theme:redline")).toBe(false);

    expect(assemble("pausieren", { best: song })[0]?.id).toBe("play-toggle");
    expect(assemble("nach", { best: song })[0]?.id).toBe(song.id);
    expect(assemble("nach", { best: song }).some((item) => item.id === "next")).toBe(true);
    expect(assemble("hell", { best: song })[0]?.id).toBe(song.id);

    const music = assemble("night", { spotify: [song] });
    const songIndex = music.findIndex((item) => item.id === song.id);
    const weakCommand = music.findIndex((item) => item.group === "commands-late");
    expect(songIndex).toBeGreaterThanOrEqual(0);
    if (weakCommand >= 0) expect(songIndex).toBeLessThan(weakCommand);
  });

  it("lifts the best hit and waits for Spotify before taking a vague own one", () => {
    const own: PaletteItem = { ...song, id: "playlists:own", group: "library", label: "Songs for the night" };
    expect(assemble("songs", { best: own, library: [own], spotify: [song] }).find((item) => item.group === "top")?.id).toBe(own.id);
    expect(assemble("for ght", { library: [own], searching: true }).some((item) => item.group === "top")).toBe(false);
    expect(assemble("for ght", { library: [own] }).some((item) => item.group === "top")).toBe(true);
  });

  it("finds known songs and artists from parts of their names", () => {
    const { songs, artists } = buildKnownMusic([{ tracks: [track("Zimmer 14", "a"), track("Nachtbus", "b"), track("Nachtbus", "b")] }]);
    expect(songs).toHaveLength(2);
    expect(songScore("zim", songs[0]!)).toBeGreaterThanOrEqual(65);
    expect(songScore("zim mir", songs[0]!)).toBeGreaterThanOrEqual(65);
    expect(songScore("mira", songs[0]!)).toBeLessThan(65);
    expect(songScore("immer", songs[0]!)).toBe(0);
    expect(artistScore("mira", { ...artists[0]!, songs: 3 })).toBeGreaterThan(songScore("mira", { title: "miracle", creators: "x" }));
    expect(artistScore("mira", artists[0]!)).toBeLessThan(65);
  });

  it("is only sure about liked or played songs, not about remixes", () => {
    const titles = ["Lucid Dreams - Remix", "Lucid Dreams", "Zimmer 14 (Sped Up)", "Live Forever"];
    const { songs } = buildKnownMusic([{ tracks: titles.map((title, index) => track(title, String(index))) }]);
    const [remix, original, spedUp, live] = songs;
    expect(songScore("lucid dre", remix!)).toBeLessThan(65);
    expect(songScore("lucid dre", original!)).toBeGreaterThanOrEqual(65);
    expect(songScore("lucid dreams rem", remix!)).toBeGreaterThanOrEqual(65);
    expect(songScore("zimmer 14", spedUp!)).toBeLessThan(65);
    expect(songScore("live for", live!)).toBeGreaterThanOrEqual(65);
    const mixed = buildKnownMusic([{ tracks: [track("Nachtbus", "a")] }, { tracks: [track("Nachtbus", "a"), track("Hellrot", "b")], passing: true }]).songs;
    expect(songScore("nacht", mixed[0]!)).toBeGreaterThanOrEqual(65);
    expect(songScore("hellrot", mixed[1]!)).toBeLessThan(65);
  });

  it("limits the palette to commands after a leading >", () => {
    const items = assemble("> zufall", { spotify: [song] });
    expect(items.map((item) => item.id)).toContain("shuffle");
    expect(items.some((item) => item.id === song.id || item.action.kind === "search")).toBe(false);
  });

  it("turns typed values into volume and seek actions", () => {
    expect(paletteIntents("laut 40", playback, true)[0]?.action).toEqual({ kind: "volume", percent: 40 });
    expect(paletteIntents("75%", playback, true)[0]?.action).toEqual({ kind: "volume", percent: 75 });
    expect(paletteIntents("1:30", playback, true)[0]?.action).toEqual({ kind: "seek", ms: 90_000 });
    expect(paletteIntents("+30", playback, true)[0]?.action).toEqual({ kind: "seek", ms: 42_000 });
    expect(paletteIntents("-60", playback, true)[0]?.action).toEqual({ kind: "seek", ms: 0 });
    expect(paletteIntents("1:30", undefined, true)).toEqual([]);
    expect(paletteIntents("nightcall", playback, true)).toEqual([]);
  });

  it("groups in display order and wraps the selection", () => {
    expect(groupPaletteItems(assemble("")).map((entry) => entry.group)).toEqual(["playback", "navigate"]);
    // 6 tiles, then 5 rows in two columns
    const blocks = [{ count: 6, columns: 6 }, { count: 5, columns: 2 }];
    expect(moveInGrid(blocks, 1, "ArrowRight")).toBe(2);
    expect(moveInGrid(blocks, 5, "ArrowRight")).toBeUndefined();
    expect(moveInGrid(blocks, 4, "ArrowDown")).toBe(7);
    expect(moveInGrid(blocks, 9, "ArrowDown")).toBe(10);
    expect(moveInGrid(blocks, 10, "ArrowDown")).toBe(0);
    expect(moveInGrid(blocks, 7, "ArrowUp")).toBe(3);
    expect(moveInGrid(blocks, 0, "ArrowUp")).toBe(10);
    expect(moveSelection(3, 10, "PageDown")).toBe(9);
    expect(moveSelection(3, 10, "PageUp")).toBe(0);
  });
});
