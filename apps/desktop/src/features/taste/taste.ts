export interface TasteArtist { uri: string; name: string; share: number; direction: number | null }
export interface TasteTrack { uri: string; artistUri: string; weight: number }
export interface TasteProfile {
  artists: TasteArtist[];
  directions: number[];
  tracks: TasteTrack[];
  /** everyone ever played */
  heardArtists: string[];
}

export interface Direction { share: number; artists: TasteArtist[] }

export function directionsOf(taste: TasteProfile): Direction[] {
  return taste.directions.map((share, index) => ({
    share,
    artists: taste.artists.filter((artist) => artist.direction === index),
  }));
}

const CORE = 8;

/** order shifts daily, the top stays */
export function sameDirection(a: readonly string[], b: readonly string[]): boolean {
  const left = a.slice(0, CORE);
  const right = new Set(b.slice(0, CORE));
  const smaller = Math.min(left.length, right.size);
  return smaller > 0 && left.filter((uri) => right.has(uri)).length >= smaller / 2;
}
