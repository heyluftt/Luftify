import type { FxSim } from "../engine";
import { TAU, flick, slots, wrap } from "./simTools";

const BALLS = 18;
const GAP = .2045;
export function bearing(): FxSim {
  const data = slots();
  const angle = Array.from({ length: BALLS }, (_, ball) => -Math.PI / 2 + (ball - BALLS / 2) * GAP);
  const speed = new Float32Array(BALLS);
  const roll = new Float32Array(BALLS);
  let push = 1.2;
  let drive = 0;
  return { data, step(dt, time, input) {
    if (time > push) { push = time + 5 + Math.random() * 4; drive = (Math.random() > .5 ? 1 : -1) * (15 + Math.random() * 8); }
    drive *= Math.exp(-dt * 1.7);
    const down = -Math.PI / 2 + Math.sin(time * .5) * .22;
    for (let ball = 0; ball < BALLS; ball++) {
      speed[ball]! += (-Math.sin(angle[ball]! - down) * 7.5 + drive + flick(angle[ball]!, input) * 9 - speed[ball]! * .7) * dt;
      angle[ball]! += speed[ball]! * dt;
      roll[ball]! += speed[ball]! * dt * 9;
    }
    for (let pass = 0; pass < 4; pass++) for (let ball = 0; ball < BALLS; ball++) {
      const other = (ball + 1) % BALLS;
      const apart = wrap(angle[other]! - angle[ball]!);
      if (apart > -Math.PI * .2 && apart < GAP) {
        const fix = (GAP - apart) / 2;
        angle[ball]! -= fix;
        angle[other]! += fix;
        const closing = speed[ball]! - speed[other]!;
        if (closing > 0) { const hit = closing * .93; speed[ball]! -= hit; speed[other]! += hit; }
      }
    }
    for (let ball = 0; ball < BALLS; ball++) { data[ball * 4] = Math.cos(angle[ball]!); data[ball * 4 + 1] = Math.sin(angle[ball]!); data[ball * 4 + 2] = roll[ball]!; }
  } };
}
