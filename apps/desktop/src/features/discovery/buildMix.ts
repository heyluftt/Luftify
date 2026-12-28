import type { MediaItem } from "@luft/protocol-types";
import { artistKey, rankDiscovery, type DiscoveryCandidate, type DiscoveryPick, type KnownMusic } from "./discoveryRanking";
import type { MixLane, MixSeed } from "./mixLanes";
import { drawWeighted, seats } from "./seats";

export const MIX_SIZE = 30;
const ENOUGH_FROM_RADIO = 12;
const BLOCK = 3;

export interface MixSources {
  radio: (seed: string) => Promise<MediaItem[]>;
  search: (seed: MixSeed) => Promise<DiscoveryCandidate[]>;
}

export interface MixContext {
  known: KnownMusic;
  heardArtists: ReadonlySet<string>;
  previous: ReadonlySet<string>;
  usable: (tracks: MediaItem[]) => Promise<(track: MediaItem) => boolean>;
  penalty: (uri: string) => number;
  random?: () => number;
}

async function around(seed: MixSeed, sources: MixSources, weight = 2): Promise<DiscoveryCandidate[]> {
  const tracks = seed.track ? await sources.radio(seed.track) : [];
  if (tracks.length >= ENOUGH_FROM_RADIO) return tracks.map((track) => ({ track, source: seed.track!, weight }));
  return sources.search(seed);
}

export async function buildMix(lane: MixLane, sources: MixSources, context: MixContext, extra: DiscoveryCandidate[] = []): Promise<DiscoveryPick[]> {
  const random = context.random ?? Math.random;
  const strange = (track: MediaItem) => track.creators.every((creator) => !context.heardArtists.has(artistKey(creator)));
  const lists: DiscoveryPick[][] = [];
  for (const group of lane.groups) {
    const found: DiscoveryCandidate[] = [];
    for (const seed of group.seeds) {
      const near = await around(seed, sources);
      found.push(...near);
      if (lane.kind !== "new") continue;
      // noch ein schritt weiter, von jemand unbekanntem aus
      const [next] = drawWeighted(near.filter(({ track }) => strange(track)), () => 1, 1, random);
      if (next) found.push(...await around({ creator: next.track.creators[0]!, track: next.track.uri }, sources, 3));
    }
    const usable = await context.usable(found.map(({ track }) => track));
    lists.push(rankDiscovery(
      found.filter(({ track }) => usable(track) && (lane.kind !== "new" || strange(track))),
      context.known, context.previous, random, context.penalty, MIX_SIZE,
    ));
  }
  if (extra.length) {
    const usable = await context.usable(extra.map(({ track }) => track));
    lists.push(rankDiscovery(extra.filter(({ track }) => usable(track)), context.known, context.previous, random, context.penalty, MIX_SIZE));
  }
  const weights = lane.groups.map(({ weight }) => weight);
  if (extra.length) weights.push(Math.max(...weights, 0) / 3);
  return blend(lists, weights);
}

/** short runs per group, not a jump after each song */
export function blend(lists: DiscoveryPick[][], weights: readonly number[], size = MIX_SIZE): DiscoveryPick[] {
  if (lists.length === 1) return lists[0]!.slice(0, size);
  const share = seats(weights.map((weight, index) => lists[index]!.length ? weight : 0), size);
  const uris = new Set<string>();
  const queues = lists.map((list, index) => {
    const own: DiscoveryPick[] = [];
    for (const pick of list) {
      if (own.length >= share[index]!) break;
      if (uris.has(pick.track.uri)) continue;
      uris.add(pick.track.uri);
      own.push(pick);
    }
    return own;
  });
  const mixed: DiscoveryPick[] = [];
  while (queues.some((queue) => queue.length)) for (const queue of queues) mixed.push(...queue.splice(0, BLOCK));
  return mixed;
}
