import type { FxScene } from "../engine";
import { GLITCH, ICE } from "./nameCold";
import { FIRE, MAGMA } from "./nameHeat";
import { HOLO, PEARL } from "./nameIris";
import { GLOW, NEON, SHINE } from "./nameLight";
import { CHROME, GOLD_NAME } from "./nameMetal";

/** Keys from PROFILE_NAME_EFFECTS. */
export const NAME_SCENES: Record<string, FxScene> = {
  shine: SHINE, glow: GLOW, rainbow: PEARL, fire: FIRE, ice: ICE, glitch: GLITCH, gold: GOLD_NAME, chrome: CHROME, neon: NEON, holo: HOLO, magma: MAGMA,
};

/** Space around the letters, in em. */
export const nameRoom = (effect: string) => effect === "fire" ? .95 : .62;
