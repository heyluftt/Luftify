import type { FxScene } from "../engine";
import { HARBOUR_CITY } from "./cityBackdrop";
import { AURORA_LAKE, NEBULA } from "./skyBackdrops";
import { CLOUD_SEA, PAPER_HILLS } from "./softBackdrops";
import { MOONLIT, REEF, SUNSET } from "./waterBackdrops";

/** Keys from PROFILE_BANNERS; "cover" has no scene of its own. */
export const BACKDROPS: Record<string, FxScene> = {
  aurora: AURORA_LAKE, sunset: SUNSET, nebula: NEBULA, midnight: MOONLIT, ocean: REEF, city: HARBOUR_CITY, candy: CLOUD_SEA, mono: PAPER_HILLS,
};
