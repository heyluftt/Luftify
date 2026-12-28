import { create } from "zustand";
import type { SavedMix } from "./mixLibrary";
import type { LaneKind } from "./mixLanes";

export interface AutoMix extends SavedMix { kind: LaneKind; lead: string[]; artists: string[] }
interface Saved { mixes: AutoMix[]; recent: string[]; unheard: string[] }
interface Store extends Saved {
  /** id of the old mix, "" = a new one */
  mixing: string | undefined;
  failed: boolean;
  save: (next: Partial<Saved>) => void;
}

const KEY = "luftify.mixes.v1";
const RECENT = 400;

function read(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>;
    return {
      mixes: (saved.mixes ?? []).filter((mix) => mix.id && mix.picks?.length > 0),
      recent: saved.recent ?? [], unheard: saved.unheard ?? [],
    };
  } catch { return { mixes: [], recent: [], unheard: [] }; }
}

export const useAutoMixes = create<Store>((set, get) => ({
  ...read(),
  mixing: undefined,
  failed: false,
  save: (next) => {
    set(next.recent ? { ...next, recent: next.recent.slice(0, RECENT) } : next);
    const { mixes, recent, unheard } = get();
    try { localStorage.setItem(KEY, JSON.stringify({ mixes, recent, unheard })); } catch { /* morgen neu */ }
  },
}));

export const mixedToday = (mix: Pick<SavedMix, "createdAt">, now = new Date()) =>
  new Date(mix.createdAt).toDateString() === now.toDateString();
