import type { EntitySummary, MediaItem } from "@luft/protocol-types";
import { matchKey } from "../textMatch";

export type KnownSong = { track: MediaItem; title: string; creators: string; version?: string; passing?: boolean; context?: { uri: string; tracks: MediaItem[] } };
export type KnownArtist = { entry: EntitySummary; name: string; songs: number };
export type KnownMusic = { songs: KnownSong[]; artists: KnownArtist[] };
/** `passing`: only sits in a playlist, neither liked nor played lately */
export type KnownSource = { tracks: MediaItem[]; contextUri?: string; passing?: boolean };

/** good enough to play on Enter without asking Spotify */
export const SURE_SCORE = 65;
const FAMILIAR_ARTIST = 3;
const VERSION = /\b(remix|sped up|speed up|slowed|reverb|nightcore|live|cover|karaoke|instrumental|acoustic|akustik|demo|8d|bootleg|mashup)\b/g;

export function buildKnownMusic(sources: KnownSource[]): KnownMusic {
  const songs = new Map<string, KnownSong>();
  const artists = new Map<string, KnownArtist>();
  for (const { tracks, contextUri, passing } of sources) {
    for (const track of tracks) {
      if (songs.has(track.uri) || !track.playable) continue;
      songs.set(track.uri, {
        track,
        title: plainKey(track.title),
        creators: plainKey(track.creators.map((creator) => creator.name).join(" ")),
        version: versionOf(track.title),
        ...(passing ? { passing } : {}),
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
export function songScore(query: string, song: Pick<KnownSong, "title" | "creators" | "version" | "passing">): number {
  const needle = plainKey(query);
  if (!needle) return 0;
  const score = wordScore(needle, song);
  // playlists are full of covers and remixes, spotify knows the original
  const asked = !song.version || needle.split(" ").some((word) => word.length > 1 && ` ${song.version}`.includes(` ${word}`));
  return asked && !song.passing ? score : Math.min(score, SURE_SCORE - 5);
}

function wordScore(needle: string, song: Pick<KnownSong, "title" | "creators">): number {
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

/** "remix" from "Song - Remix" or "Song (Remix)", not from "Live Forever" */
function versionOf(title: string): string {
  const suffix = plainKey(/(?:\s[-–]\s|[([]).*$/.exec(title)?.[0] ?? "");
  return suffix.match(VERSION)?.join(" ") ?? "";
}

function plainKey(value: string): string {
  return matchKey(value).replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
