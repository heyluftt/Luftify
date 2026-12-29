import type { EntitySummary, MediaItem } from "@luft/protocol-types";
import { matchKey } from "../textMatch";

export type KnownSong = { track: MediaItem; title: string; creators: string; context?: { uri: string; tracks: MediaItem[] } };
export type KnownArtist = { entry: EntitySummary; name: string; songs: number };
export type KnownMusic = { songs: KnownSong[]; artists: KnownArtist[] };
export type KnownSource = { tracks: MediaItem[]; contextUri?: string };

/** good enough to play on Enter without asking Spotify */
export const SURE_SCORE = 65;
const FAMILIAR_ARTIST = 3;

export function buildKnownMusic(sources: KnownSource[]): KnownMusic {
  const songs = new Map<string, KnownSong>();
  const artists = new Map<string, KnownArtist>();
  for (const { tracks, contextUri } of sources) {
    for (const track of tracks) {
      if (songs.has(track.uri) || !track.playable) continue;
      songs.set(track.uri, {
        track,
        title: plainKey(track.title),
        creators: plainKey(track.creators.map((creator) => creator.name).join(" ")),
        ...(contextUri ? { context: { uri: contextUri, tracks } } : {}),
      });
      for (const { name, uri } of track.creators) {
        if (!uri?.startsWith("spotify:artist:")) continue;
        const known = artists.get(uri);
        if (known) known.songs += 1;
        else artists.set(uri, { entry: { uri, name }, name: plainKey(name), songs: 1 });
      }
    }
  }
  return { songs: [...songs.values()], artists: [...artists.values()] };
}

/** every typed word has to start a word of the title or an artist */
export function songScore(query: string, song: Pick<KnownSong, "title" | "creators">): number {
  const needle = plainKey(query);
  if (!needle) return 0;
  if (song.title === needle) return 100;
  if (song.title.startsWith(needle)) return 88;
  const words = needle.split(" ");
  const inTitle = words.filter((word) => ` ${song.title}`.includes(` ${word}`)).length;
  if (inTitle === words.length) return 76;
  if (!words.every((word) => ` ${song.title} ${song.creators}`.includes(` ${word}`))) return 0;
  return inTitle > 0 ? 80 : 40;
}

export function artistScore(query: string, artist: Pick<KnownArtist, "name" | "songs">): number {
  const needle = plainKey(query);
  if (!needle) return 0;
  const familiar = artist.songs >= FAMILIAR_ARTIST;
  if (artist.name === needle) return familiar ? 104 : 96;
  if (artist.name.startsWith(needle)) return familiar ? 92 : 60;
  return familiar && ` ${artist.name}`.includes(` ${needle}`) ? 70 : 0;
}

export function rankKnown<T>(items: T[], score: (item: T) => number, limit: number): Array<{ item: T; score: number }> {
  return items
    .map((item) => ({ item, score: score(item) }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}

function plainKey(value: string): string {
  return matchKey(value).replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
