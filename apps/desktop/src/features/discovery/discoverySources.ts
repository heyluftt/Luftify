import type { MediaItem } from "@luft/protocol-types";
import { desktopApi } from "../../services/desktopApi";
import type { MixSources } from "./buildMix";
import { artistKey, type DiscoveryCandidate } from "./discoveryRanking";

const SEARCHED_PLAYLISTS = 2;

export function discoverySources(signal: AbortSignal): MixSources {
  const radios = new Map<string, MediaItem[]>();
  const playlists = new Map<string, MediaItem[]>();
  const check = () => { if (signal.aborted) throw new DOMException("Cancelled", "AbortError"); };
  const once = async <T,>(cache: Map<string, T[]>, key: string, load: () => Promise<T[]>): Promise<T[]> => {
    check();
    let found = cache.get(key);
    if (!found) {
      found = await load().catch(() => []);
      check();
      cache.set(key, found);
    }
    return found;
  };
  return {
    radio: (seed) => once(radios, seed, () => desktopApi.radioTracks(seed)),
    // ohne radio: playlists, in denen der künstler wirklich vorkommt
    search: async ({ creator }) => {
      const key = artistKey(creator);
      const name = creator.name.trim().toLowerCase();
      const hits = await desktopApi.search({ query: creator.name, offset: 0, limit: 12 }, signal).catch(() => undefined);
      check();
      const found: DiscoveryCandidate[] = [];
      for (const { uri } of (hits?.playlists ?? []).slice(0, SEARCHED_PLAYLISTS)) {
        const tracks = await once(playlists, uri, async () => (await desktopApi.playlist(uri, { offset: 0, limit: 100 })).tracks);
        const fits = tracks.some((track) => track.creators.some((other) => artistKey(other) === key || other.name.trim().toLowerCase() === name));
        if (fits) found.push(...tracks.map((track) => ({ track, source: uri, weight: 2 })));
      }
      return found;
    },
  };
}
