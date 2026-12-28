import { create } from "zustand";
import { z } from "zod";
import type { DiscoveryPick } from "./discoveryRanking";
import { loadMixes, persistMixes } from "./mixPersistence";

export interface SavedMix {
  id: string;
  createdAt: number;
  name: string;
  pinned: boolean;
  picks: DiscoveryPick[];
}
const KEY = "luft.discovery.library.v1";
const trackSchema = z.object({
  uri: z.string().startsWith("spotify:track:"), title: z.string(),
  source: z.literal("spotify"), itemType: z.literal("track"),
  creators: z.array(z.object({ name: z.string(), uri: z.string().optional() })),
  playable: z.boolean(), explicit: z.boolean(), coverUri: z.string().optional(),
  albumName: z.string().optional(), albumUri: z.string().optional(), durationMs: z.number().optional(),
});
const librarySchema = z.array(z.object({
  id: z.string(), createdAt: z.number().finite(), name: z.string().max(80), pinned: z.boolean(),
  picks: z.array(z.object({ track: trackSchema, novel: z.boolean(), sources: z.number() })).min(1).max(50),
})).max(5);

function read(): SavedMix[] {
  try { return librarySchema.parse(JSON.parse(localStorage.getItem(KEY) ?? "[]")) as SavedMix[]; }
  catch { return []; }
}

export const MIX_LIMIT = 5;

export function retainMixes(mixes: SavedMix[]): SavedMix[] {
  const pinned = mixes.filter((mix) => mix.pinned).slice(0, MIX_LIMIT);
  const recent = mixes.filter((mix) => !mix.pinned).slice(0, MIX_LIMIT - pinned.length);
  return [...pinned, ...recent].sort((a, b) => b.createdAt - a.createdAt);
}

interface Library {
  ready: boolean;
  mixes: SavedMix[];
  storageError: boolean;
  /** False when all places are taken. */
  keep: (mix: SavedMix) => boolean;
  rename: (id: string, name: string) => void;
  remove: (id: string) => SavedMix | undefined;
  restore: (mix: SavedMix) => boolean;
}
export const useMixLibrary = create<Library>((set, get) => {
  const save = (mixes: SavedMix[]) => {
    if (!get().ready) return;
    let storageError = false;
    try { localStorage.setItem(KEY, JSON.stringify(mixes)); } catch { storageError = true; }
    set({ mixes, storageError });
    void persistMixes(mixes).then(() => set({ storageError: false }), () => set({ storageError: true, ready: false }));
  };
  return {
    mixes: read(), storageError: false, ready: false,
    keep: ({ id, createdAt, name, picks }) => {
      const { mixes, ready } = get();
      if (!ready || !picks.length || mixes.length >= MIX_LIMIT) return false;
      if (!mixes.some((mix) => mix.id === id)) save([{ id, createdAt, name: name.slice(0, 80), pinned: true, picks }, ...mixes]);
      return true;
    },
    rename: (id, name) => {
      const trimmed = name.trim().slice(0, 80);
      const existing = get().mixes.find((mix) => mix.id === id);
      if (!trimmed || !existing || existing.name === trimmed) return;
      save(get().mixes.map((mix) => mix.id === id ? { ...mix, name: trimmed } : mix));
    },
    remove: (id) => {
      const removed = get().mixes.find((mix) => mix.id === id);
      if (removed) save(get().mixes.filter((mix) => mix.id !== id));
      return removed;
    },
    restore: (mix) => {
      const { mixes } = get();
      if (mixes.some((item) => item.id === mix.id) || mixes.length >= MIX_LIMIT) return false;
      save(retainMixes([...mixes, mix]));
      return true;
    },
  };
});

let initialization: Promise<void> | undefined;
export function initializeMixLibrary(): Promise<void> {
  return initialization ??= loadMixes(read(), (data) => librarySchema.parse(data) as SavedMix[], retainMixes)
    .then((mixes) => { useMixLibrary.setState({ mixes, ready: true, storageError: false }); })
    .catch((error) => { useMixLibrary.setState({ storageError: true, ready: false }); throw error; });
}
