import { create } from "zustand";

export interface MutedArtist { uri: string; name: string }
export interface HiddenDirection { title: string; artists: string[] }
interface Hides { artists: MutedArtist[]; directions: HiddenDirection[] }
interface Store extends Hides {
  mute: (artist: MutedArtist) => void;
  unmute: (uri: string) => void;
  hideDirection: (direction: HiddenDirection) => void;
  showDirections: () => void;
}

const KEY = "luftify.taste.v1";

function read(): Hides {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Hides>;
    return {
      artists: Array.isArray(saved.artists) ? saved.artists : [],
      directions: Array.isArray(saved.directions) ? saved.directions : [],
    };
  } catch { return { artists: [], directions: [] }; }
}

export const useTasteHides = create<Store>((set, get) => {
  const save = (next: Partial<Hides>) => {
    set(next);
    const { artists, directions } = get();
    try { localStorage.setItem(KEY, JSON.stringify({ artists, directions })); } catch { /* bleibt bis zum neustart */ }
  };
  return {
    ...read(),
    mute: (artist) => save({ artists: [...get().artists.filter(({ uri }) => uri !== artist.uri), artist] }),
    unmute: (uri) => save({ artists: get().artists.filter((artist) => artist.uri !== uri) }),
    hideDirection: (direction) => save({ directions: [...get().directions, direction] }),
    showDirections: () => save({ directions: [] }),
  };
});
