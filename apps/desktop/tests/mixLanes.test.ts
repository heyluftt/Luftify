import type { MediaItem } from "@luft/protocol-types";
import { describe, expect, it } from "vitest";
import { buildMix, type MixContext, type MixSources } from "../src/features/discovery/buildMix";
import { planLanes, sameLane } from "../src/features/discovery/mixLanes";
import { seats } from "../src/features/discovery/seats";
import type { TasteProfile } from "../src/features/taste/taste";

const artist = (name: string, share: number, direction: number | null) => ({ uri: `spotify:artist:${name}`, name, share, direction });
const taste: TasteProfile = {
  artists: [
    ...Array.from({ length: 6 }, (_, i) => artist(`rap${i}`, .1, 0)),
    ...Array.from({ length: 3 }, (_, i) => artist(`bach${i}`, .03, 1)),
    artist("greenday", .02, null),
  ],
  directions: [.8, .12],
  tracks: [], heardArtists: [],
};
taste.tracks = taste.artists.map(({ uri, name }) => ({ uri: `spotify:track:${name}`, artistUri: uri, weight: 1 }));
taste.heardArtists = taste.artists.map(({ uri }) => uri);

const track = (id: string, by: string): MediaItem => ({
  uri: `spotify:track:${id}`, title: id, source: "spotify", itemType: "track",
  creators: [{ name: by, uri: `spotify:artist:${by}` }], playable: true, explicit: false,
});
/** 40 strangers, one known */
const sources: MixSources = {
  radio: async (seed) => {
    const root = seed.replace("spotify:track:", "").split("~")[0]!.replace(/\d/, "");
    return [track(`${root}~bekannt`, `${root}0`), ...Array.from({ length: 40 }, (_, i) => track(`${root}~${seed.length}-${i}`, `${root}-fremd${i}`))];
  },
  search: async () => [],
};
const context: MixContext = {
  known: { artists: taste.artists, heardArtists: new Set(taste.heardArtists) },
  heardArtists: new Set(taste.heardArtists),
  previous: new Set(), penalty: () => 0, usable: async () => () => true, random: () => .5,
};

describe("mix lanes", () => {
  it("offers one mix across everything, one with strangers and one per direction", () => {
    const lanes = planLanes(taste, { random: () => .5 });
    expect(lanes.map(({ kind }) => kind)).toEqual(["all", "new", "direction", "direction"]);
    expect(lanes[2]!.lead).toEqual(["rap0", "rap1"]);
    const hidden = planLanes(taste, { hidden: [{ artists: lanes[3]!.artists }], random: () => .5 });
    expect(hidden.map(({ lead }) => lead[0])).not.toContain("bach0");
    expect(sameLane(lanes[2]!, { kind: "direction", artists: [...lanes[2]!.artists].reverse() })).toBe(true);
  });

  it("keeps a phase from filling the mix across everything", async () => {
    const picks = await buildMix(planLanes(taste, { random: () => .5 })[0]!, sources, context);
    const rap = picks.filter(({ track }) => track.uri.includes(":rap")).length;
    expect(picks).toHaveLength(30);
    expect(rap).toBeGreaterThan(9);
    expect(rap).toBeLessThan(22);
  });

  it("only has artists nobody played yet on new ground", async () => {
    const picks = await buildMix(planLanes(taste, { random: () => .5 })[1]!, sources, context);
    expect(picks.length).toBeGreaterThan(20);
    expect(picks.every(({ track }) => !context.heardArtists.has(track.creators[0]!.uri!))).toBe(true);
    expect(picks.some(({ track }) => track.uri.includes("greenday"))).toBe(true);
  });

  it("starts from the library before there is a listening profile", () => {
    const lanes = planLanes({ artists: [], directions: [], tracks: [], heardArtists: [] }, { library: [{ name: "Saved" }] });
    expect(lanes.map(({ kind }) => kind)).toEqual(["all"]);
    expect(planLanes({ artists: [], directions: [], tracks: [], heardArtists: [] })).toEqual([]);
  });

  it("splits seats by weight without forgetting the small ones", () => {
    expect(seats([.6, .3, .1], 10)).toEqual([6, 3, 1]);
    expect(seats([0, 1], 3)).toEqual([0, 3]);
  });
});
