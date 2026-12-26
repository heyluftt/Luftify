import type { FxScene } from "../engine";
import { BEARING, EMBER, GLASS, KINTSUGI, MERCURY, VOLT } from "./elementFrames";
import { EQUALIZER, HALO, LAUREL, RECORD, RING, STRINGS } from "./ringFrames";
import { COMET, ECLIPSE, HORIZON, ORBIT } from "./skyFrames";

/** Keys from PROFILE_FRAMES. */
export const FRAME_SCENES: Record<string, FxScene> = {
  accent: RING, glow: HALO, ember: EMBER, volt: VOLT, pulse: EQUALIZER, wave: STRINGS, orbit: ORBIT, comet: COMET, aurum: LAUREL, record: RECORD,
  glass: GLASS, mercury: MERCURY, bearing: BEARING, eclipse: ECLIPSE, kintsugi: KINTSUGI, horizon: HORIZON,
};
