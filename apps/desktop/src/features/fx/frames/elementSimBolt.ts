import type { FxSim } from "../engine";
import { slots } from "./simTools";

const MAIN = 7;
const REACH = 1.5;
const jitter = (size: number) => (Math.random() - .5) * size;

// 7 stücke stamm, dann zwei äste mit 4 und 3
function bolt(data: Float32Array, first: number, from: number, sweep: number, arch: boolean) {
  let x = Math.cos(from) * 1.03, y = Math.sin(from) * 1.03;
  let slot = first;
  const line = (toX: number, toY: number) => {
    const size = Math.min(1, REACH / Math.hypot(toX, toY));
    toX *= size; toY *= size;
    data[slot * 4] = x; data[slot * 4 + 1] = y; data[slot * 4 + 2] = toX; data[slot * 4 + 3] = toY;
    slot++; x = toX; y = toY;
  };
  for (let index = 1; index <= MAIN; index++) {
    const part = index / MAIN;
    const angle = from + sweep * part + (index < MAIN ? jitter(.11) : 0);
    const high = arch ? 1.03 + Math.sin(part * Math.PI) * .30 : 1.03 + Math.pow(part, .8) * .46;
    const radius = high + (index < MAIN ? jitter(.07) : 0);
    line(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  for (const [joint, count] of [[1, 4], [3, 3]] as const) {
    x = data[(first + joint) * 4 + 2]!; y = data[(first + joint) * 4 + 3]!;
    let angle = Math.atan2(y, x), radius = Math.hypot(x, y);
    const way = -Math.sign(sweep) * (joint === 1 ? 1 : -.5);
    for (let index = 0; index < count; index++) {
      angle += way * (.05 + Math.random() * .09);
      radius += .02 + Math.random() * .10;
      line(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
  }
}

// 0-13 entladung, 14-27 kleiner bogen, 28 stärken und ladung, 29 fußpunkte
export function storm(): FxSim {
  const data = slots();
  let big = 0, small = 0, charge = 0;
  let strike = 2.62, wait = 2.6, again = 0, hits = 0, hop = 2.55, redraw = 0;
  let from = .75, sweep = .75, side = 2.6, span = .9;
  return { data, step(dt, time, input) {
    charge = Math.min(1, charge + dt / wait);
    if (time > strike) {
      if (hits === 0 && time > 3) { from = input.over ? Math.atan2(input.y, input.x) - .3 : Math.random() * Math.PI * 2; sweep = (Math.random() > .5 ? 1 : -1) * (.5 + Math.random() * .5); }
      wait = 1.3 + Math.random() * 1.7;
      strike = time + wait;
      hits = 3;
      again = 0;
    }
    if (hits && (again -= dt) <= 0) {
      bolt(data, 0, from, sweep, false);
      big = hits === 3 ? 1 : .8;
      hits--;
      again = .07 + Math.random() * .09;
      charge = hits * .3;
    }
    if (time > hop) {
      hop = time + .32 + Math.random() * .75 * (1.4 - charge);
      if (time > 3) { side = Math.random() * Math.PI * 2; span = (Math.random() > .5 ? 1 : -1) * (.55 + Math.random() * .6); }
      small = .85;
      redraw = 0;
    }
    if (small > .25 && (redraw -= dt) <= 0) { redraw = .06; bolt(data, 14, side, span, true); }
    big *= Math.exp(-dt * (hits ? 1.4 : 3.1));
    small *= Math.exp(-dt * 3.4);
    data.set([big, small, charge, 0, Math.cos(from + sweep * .3), Math.sin(from + sweep * .3), Math.cos(side + span / 2), Math.sin(side + span / 2)], 112);
  } };
}
