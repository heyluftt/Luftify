import type { MediaCreator } from "@luft/protocol-types";
import { directionsOf, sameDirection, type TasteArtist, type TasteProfile } from "../taste/taste";
import { drawWeighted, seats } from "./seats";

export type LaneKind = "all" | "new" | "direction";
export interface MixSeed { creator: MediaCreator; track?: string }
export interface SeedGroup { weight: number; seeds: MixSeed[] }
export interface MixLane { kind: LaneKind; lead: string[]; artists: string[]; groups: SeedGroup[] }

const MAX_DIRECTIONS = 4;
const DIRECTION_SEEDS = 5;
const ALL_SEEDS = 7;
const LOOSE_SEEDS = 3;
const TRACK_CHOICE = 6;

interface Options {
  hidden?: readonly { artists: string[] }[];
  muted?: ReadonlySet<string>;
  library?: readonly MediaCreator[];
  random?: () => number;
}

export function planLanes(taste: TasteProfile, options: Options = {}): MixLane[] {
  const { hidden = [], muted = new Set<string>(), library = [], random = Math.random } = options;
  const tracks = new Map<string, string[]>();
  for (const { uri, artistUri } of taste.tracks) {
    const list = tracks.get(artistUri) ?? [];
    if (list.length < TRACK_CHOICE) tracks.set(artistUri, [...list, uri]);
  }
  const seedsFrom = (artists: readonly TasteArtist[], count: number, weight = (artist: TasteArtist) => Math.sqrt(artist.share)): MixSeed[] => {
    const drawn = drawWeighted(artists, weight, count, random);
    const used = new Set<string>();
    // bei nur einem künstler eben mehrere songs von ihm
    return Array.from({ length: Math.min(count, artists.length === 1 ? count : drawn.length) }, (_, index) => {
      const artist = drawn[index % drawn.length]!;
      const free = (tracks.get(artist.uri) ?? []).filter((uri) => !used.has(uri));
      const track = free[Math.floor(random() * free.length)];
      if (track) used.add(track);
      return { creator: { name: artist.name, uri: artist.uri }, ...(track ? { track } : {}) };
    });
  };

  const directions = directionsOf(taste)
    .map((direction) => ({ ...direction, artists: direction.artists.filter(({ uri }) => !muted.has(uri)) }))
    .filter(({ artists }) => artists.length > 0
      && !hidden.some((entry) => sameDirection(entry.artists, artists.map(({ uri }) => uri))))
    .slice(0, MAX_DIRECTIONS);
  const loose = taste.artists.filter((artist) => artist.direction === null && !muted.has(artist.uri));
  const looseShare = loose.reduce((sum, artist) => sum + artist.share, 0);

  if (!directions.length && !loose.length) {
    const seeds = drawWeighted(library.filter(({ name }) => name.trim()), () => 1, ALL_SEEDS, random).map((creator) => ({ creator }));
    return seeds.length ? [{ kind: "all", lead: [], artists: [], groups: [{ weight: 1, seeds }] }] : [];
  }

  const everything = [...directions.map(({ share, artists }) => ({ share, artists })), ...(loose.length ? [{ share: looseShare, artists: loose }] : [])];
  const mixed = everything.map(({ share }) => Math.sqrt(share));
  const counts = seats(mixed, ALL_SEEDS);
  const lanes: MixLane[] = [{
    kind: "all", lead: [], artists: [],
    groups: everything.flatMap(({ artists }, index) => counts[index]
      ? [{ weight: mixed[index]!, seeds: seedsFrom(artists, counts[index]!) }] : []),
  }, {
    kind: "new", lead: [], artists: [],
    groups: [
      ...directions.map(({ share, artists }) => ({ weight: share ** .25, seeds: seedsFrom(artists, 1) })),
      // was nirgends dazugehört, führt am weitesten weg
      ...(loose.length ? [{ weight: 1.5, seeds: seedsFrom(loose, LOOSE_SEEDS, () => 1) }] : []),
    ],
  }];
  for (const { artists } of directions) lanes.push({
    kind: "direction",
    lead: artists.slice(0, 2).map(({ name }) => name),
    artists: artists.slice(0, 12).map(({ uri }) => uri),
    groups: [{ weight: 1, seeds: seedsFrom(artists, DIRECTION_SEEDS) }],
  });
  return lanes;
}

export const sameLane = (a: Pick<MixLane, "kind" | "artists">, b: Pick<MixLane, "kind" | "artists">) =>
  a.kind === b.kind && (a.kind !== "direction" || sameDirection(a.artists, b.artists));
