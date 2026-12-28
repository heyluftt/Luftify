import type { FxScene } from "../engine";
import { AURORA, BOKEH, DUST, RIBBONS, STARS } from "./lightEffects";
import { PETALS, SILK, SMOKE, SPHERES } from "./matterEffects";
import { RAIN } from "./rainScene";

/** Keys from PROFILE_EFFECTS. */
export const BANNER_SCENES: Record<string, FxScene> = {
  stars: STARS, sparkle: DUST, waves: RIBBONS, veil: AURORA, lights: BOKEH, petals: PETALS, rain: RAIN, smoke: SMOKE, spheres: SPHERES, silk: SILK,
};
