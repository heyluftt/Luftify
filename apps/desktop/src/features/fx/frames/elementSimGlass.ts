import type { FxSim } from "../engine";
import { TAU, slots, wrap } from "./simTools";

const WIDTHS = [1.3, .7, 1.05, .6, 1.4, .85, 1.15, .65, 1.35, .75, 1.2, .8];
export const SHARDS = WIDTHS.length;
const TOTAL = WIDTHS.reduce((sum, width) => sum + width, 0);
export const shardStart = (index: number) => WIDTHS.slice(0, index).reduce((sum, width) => sum + width, 0) / TOTAL * TAU - Math.PI;
const MIDDLES = WIDTHS.map((_, index) => (shardStart(index) + shardStart(index + 1)) / 2 + .07);

// je scherbe: abstand, drehung, neigung; danach blitz und wo er läuft
export function splinters(): FxSim {
  const data = slots();
  const speed = new Float32Array(SHARDS * 4);
  let burstAt = 1.2, from = 2.2, flash = 0, closed = true;
  return { data, step(dt, time, input) {
    if (time > burstAt + 9) { burstAt = time; from = Math.random() * TAU; closed = false; }
    const since = time - burstAt;
    const loose = since < 3.4;
    if (!loose && !closed && since > 3.75) { closed = true; flash = 1; }
    for (let index = 0; index < SHARDS; index++) {
      const at = index * 4, angle = MIDDLES[index]!, odd = Math.sin(index * 7.3), late = Math.abs(wrap(angle - from)) * .11;
      const open = since > late && loose ? .5 + .5 * Math.cos(Math.min(Math.PI, late * 6)) : 0;
      const near = input.over ? Math.max(0, 1 - Math.hypot(input.x - Math.cos(angle) * 1.2, input.y - Math.sin(angle) * 1.2) / .6) : 0;
      const stiff = loose ? 14 : 90, damp = loose ? 3.4 : 11;
      const goals = [.012 + .010 * Math.sin(time * .9 + index * 1.7) + open * (.055 + .035 * odd) + near * .085, open * odd * .13 + near * .10 * odd,
        .20 * Math.sin(time * .55 + index * 2.1) + open * .35 * odd + near * .5 * Math.cos(angle), .20 * Math.cos(time * .47 + index * 1.3) - open * .3 * Math.cos(index * 3.1) + near * .5 * Math.sin(angle)];
      for (let part = 0; part < 4; part++) {
        speed[at + part]! += ((goals[part]! - data[at + part]!) * stiff - speed[at + part]! * damp) * dt;
        data[at + part]! += speed[at + part]! * dt;
      }
    }
    flash *= Math.exp(-dt * 1.9);
    data[48] = flash;
    data[49] = from + since * 2.2;
    data[50] = Math.exp(-since * 1.4);
  } };
}
