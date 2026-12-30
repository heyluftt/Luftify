import { create } from "zustand";

/** "system" follows Windows (reduced motion → off, otherwise full). */
export type MotionChoice = "system" | "full" | "subtle" | "off";
export type MotionLevel = Exclude<MotionChoice, "system">;

/** a game or video filling a screen, "covering" if its the one Luftify is on */
export type FullscreenApp = "none" | "elsewhere" | "covering";

const KEY = "luft.motion";
const QUIET_KEY = "luft.motion.quietGames";
const CHOICES: readonly MotionChoice[] = ["system", "full", "subtle", "off"];

function stored(): MotionChoice {
  try {
    const value = localStorage.getItem(KEY) as MotionChoice | null;
    return value && CHOICES.includes(value) ? value : "system";
  } catch {
    return "system";
  }
}

function storedQuiet(): boolean {
  try {
    return localStorage.getItem(QUIET_KEY) === "1";
  } catch {
    return false;
  }
}

function systemReduces(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/** The root carries the choice; styles/motion/levels.css reads it. */
function apply(choice: MotionChoice, resting = false) {
  const root = document.documentElement;
  if (resting) root.dataset.motion = "off";
  else if (choice === "system") delete root.dataset.motion;
  else root.dataset.motion = choice;
}

interface MotionStore {
  choice: MotionChoice;
  quietGames: boolean;
  game: FullscreenApp;
  resting: boolean;
  set: (choice: MotionChoice) => void;
  setQuietGames: (quiet: boolean) => void;
  setGame: (game: FullscreenApp) => void;
}

const rests = (game: FullscreenApp, quiet: boolean) => game === "covering" || (quiet && game === "elsewhere");

/** How much the app moves. A per-device convenience, stored locally. */
export const useMotionChoice = create<MotionStore>((set, get) => ({
  choice: stored(),
  quietGames: storedQuiet(),
  game: "none",
  /** a game fills a screen, see gameRest.ts */
  resting: false,
  set: (choice) => {
    try { localStorage.setItem(KEY, choice); } catch { /* stays for this session */ }
    apply(choice, get().resting);
    set({ choice });
  },
  setQuietGames: (quietGames) => {
    try { localStorage.setItem(QUIET_KEY, quietGames ? "1" : "0"); } catch { /* stays for this session */ }
    const resting = rests(get().game, quietGames);
    apply(get().choice, resting);
    set({ quietGames, resting });
  },
  setGame: (game) => {
    if (game === get().game) return;
    const resting = rests(game, get().quietGames);
    apply(get().choice, resting);
    set({ game, resting });
  },
}));

apply(useMotionChoice.getState().choice);

export function resolveMotion(choice: MotionChoice): MotionLevel {
  if (choice !== "system") return choice;
  return systemReduces() ? "off" : "full";
}

/** The level in effect right now, for code outside React. */
export function motionLevel(): MotionLevel {
  return useMotionChoice.getState().resting ? "off" : chosenMotion();
}

/** Only the setting: for lyrics and videos someone may watch beside a game. */
export function chosenMotion(): MotionLevel {
  return resolveMotion(useMotionChoice.getState().choice);
}

/** True when animations should stay still (setting "off", or Windows asks for it). */
export function prefersLessMotion(): boolean {
  return motionLevel() === "off";
}

/** React variant of {@link prefersLessMotion}; re-renders when the setting changes. */
export function useLessMotion(): boolean {
  return useMotionChoice((state) => state.resting || resolveMotion(state.choice) === "off");
}
