import type { FxSim } from "../engine";
import { slots } from "./simTools";

const SPARKS = 12;
// 0-11 funken, 12-14 restleben, 16 wind und böe
export function blaze(): FxSim {
  const data = slots();
  const life = data.subarray(48, 48 + SPARKS);
  const pace = new Float32Array(SPARKS).fill(1);
  let next = 1.9;
  let left = 0;
  let from = 1.35;
  let lean = 0;
  let gust = 0;
  const spark = (index: number, angle: number, power: number) => {
    const at = index * 4;
    data[at] = Math.cos(angle) * 1.05;
    data[at + 1] = Math.sin(angle) * 1.05;
    data[at + 2] = Math.cos(angle) * (.25 + Math.random() * .45) * power;
    data[at + 3] = Math.sin(angle) * (.2 + Math.random() * .4) * power + .3;
    life[index] = 1;
    pace[index] = .55 + Math.random() * .7;
  };
  return { data, step(dt, time, input) {
    if (time > next) {
      next = time + 3 + Math.random() * 4;
      left = 1;
      from = .3 + Math.random() * 2.5;
      for (let index = 0; index < 6; index++) spark(index, from + (Math.random() - .5) * .7, 1.5);
    }
    left *= Math.exp(-dt * 1.5);
    gust += (left - gust) * dt * 7;
    const wind = (Math.sin(time * .7) + Math.sin(time * 1.63)) * .11 + (input.over ? input.vx * .16 : 0);
    lean += (Math.max(-.9, Math.min(.9, wind)) - lean) * dt * 3.5;
    for (let index = 0; index < SPARKS; index++) {
      const at = index * 4;
      life[index]! -= dt * pace[index]!;
      if (life[index]! <= 0) { if (Math.random() < dt * 2.2) spark(index, .2 + Math.random() * 2.75, 1); continue; }
      data[at + 2]! += (Math.sin(time * 6 + index * 2.4) * 1.5 + lean * 2.2 - data[at + 2]! * 1.5) * dt;
      data[at + 3]! += (1.05 - data[at + 3]! * 1.3) * dt;
      data[at]! += data[at + 2]! * dt;
      data[at + 1]! += data[at + 3]! * dt;
    }
    data[64] = lean;
    data[65] = gust;
    data[66] = Math.cos(from) * 1.15;
    data[67] = Math.sin(from) * 1.15;
  } };
}
