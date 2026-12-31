import type { FxInput, FxSim } from "../engine";
import { TAU, flick, slots } from "./simTools";

// zeiger weich nachgezogen
function follow(data: Float32Array, at: number, dt: number, input: FxInput) {
  const ease = 1 - Math.exp(-dt * 7);
  if (input.over) {
    data[at]! += (input.x - data[at]!) * ease;
    data[at + 1]! += (input.y - data[at + 1]!) * ease;
  }
  data[at + 2]! += ((input.over ? 1 : 0) - data[at + 2]!) * ease * .6;
}
const stroke = (input: FxInput) => { const angle = Math.atan2(input.y, input.x); return input.over ? flick(angle, input) : 0; };
const swell = (from: number, length: number, time: number) => time < from || time > from + length ? 0 : Math.sin((time - from) / length * Math.PI);

// rastet wie eine lünette
export function bezel(): FxSim {
  const data = slots();
  let speed = 0, turnAt = 4.5, way = 1, shineAt = 1.5, from = 1.2;
  return { data, step(dt, time, input) {
    if (time > turnAt) { speed += way * (5.5 + Math.random() * 3.5); way = Math.random() > .3 ? way : -way; turnAt = time + 5 + Math.random() * 4; }
    if (time > shineAt + 2.4) { shineAt = time + 1.5 + Math.random() * 3; from = Math.random() * TAU; }
    speed += (-Math.sin(data[0]! * 12) * 34 - speed * 3.4 + stroke(input) * 16) * dt;
    data[0] = (data[0]! + speed * dt) % TAU;
    data[1] = speed;
    data[2] = from + (time - shineAt) * 1.5;
    data[3] = swell(shineAt, 2.4, time) ** 2;
    follow(data, 4, dt, input);
  } };
}

export function halo(): FxSim {
  const data = slots();
  data[5] = 1;
  let waveAt = 1.9;
  return { data, step(dt, time, input) {
    if (time > waveAt + 2.6) waveAt = time + 2.4 + Math.random() * 3;
    const run = (time - waveAt) / 2.6;
    data[5] = run < 0 ? 1 : 1 - (1 - run) ** 2;
    data[4] = run < 0 ? Math.max(0, 1 + run * 3.2) ** 2 : Math.exp(-run * 6);
    follow(data, 0, dt, input);
  } };
}

export function record(): FxSim {
  const data = slots();
  let speed = 1.9, flashAt = 1.9;
  return { data, step(dt, time, input) {
    if (time > flashAt + 1.5) { flashAt = time + 3 + Math.random() * 5; data[3] = Math.random() * TAU; }
    speed += ((1.9 - speed) * 2.2 + stroke(input) * 26) * dt;
    data[0] = (data[0]! + speed * dt) % TAU;
    if (!data[3]) data[3] = .9;
    data[2] = swell(flashAt, 1.5, time) ** 3;
  } };
}

const LEAVES = 12;
export function laurel(): FxSim {
  const data = slots();
  const speed = new Float32Array(LEAVES * 2);
  let shineAt = 1.1, gustAt = 3.5;
  return { data, step(dt, time, input) {
    if (time > shineAt + 3) shineAt = time + 1.5 + Math.random() * 3;
    if (time > gustAt + 2.2) gustAt = time + 3 + Math.random() * 4;
    for (let half = 0; half < 2; half++) for (let leaf = 0; leaf < LEAVES; leaf++) {
      const at = half * LEAVES + leaf;
      const angle = .4 + leaf * .232;
      const world = half ? -Math.PI / 2 - angle : angle - Math.PI / 2;
      const gust = swell(gustAt + leaf * .09, 1.1, time) * Math.sin(time * 13 + leaf) * 26;
      const goal = .035 * Math.sin(time * 1.4 + leaf * .8 + half * 1.7);
      speed[at]! += ((goal - data[at]!) * 150 - speed[at]! * 7 + gust + flick(world, input) * 22 * (half ? 1 : -1)) * dt;
      data[at] = Math.max(-.4, Math.min(.4, data[at]! + speed[at]! * dt));
    }
    data[24] = .3 + (time - shineAt) / 3 * 2.5;
    data[25] = swell(shineAt, 3, time);
    data[26] = .03 * Math.sin(time * 1.1) + swell(gustAt, 1.4, time) * .04 * Math.sin(time * 9);
  } };
}
