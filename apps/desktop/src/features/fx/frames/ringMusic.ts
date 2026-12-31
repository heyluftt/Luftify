import type { FxSim } from "../engine";
import { slots } from "./simTools";

const COLUMNS = 32;
const BEAT = 60 / 112;
const hit = (time: number, every: number, late: number, fall: number) => { const at = (time / every + 8 - late) % 1; return Math.exp(-at * every * fall); };

// höhen, spitzen ab 32, bassschlag auf 64
export function equalizer(): FxSim {
  const data = slots();
  const speed = new Float32Array(COLUMNS);
  const fall = new Float32Array(COLUMNS);
  return { data, step(dt, time, input) {
    const bar = Math.floor(time / BEAT) % 16;
    const quiet = bar === 14 || bar === 15;
    const kick = quiet ? 0 : hit(time, BEAT, 0, 7);
    const snare = hit(time, BEAT * 2, .5, 9) * (quiet ? 1.2 : 1);
    const hat = hit(time, BEAT / 2, .5, 16);
    const drop = bar === 0 ? .3 : 0;
    for (let column = 0; column < COLUMNS; column++) {
      const side = Math.min(column, COLUMNS - column) / (COLUMNS / 2);
      const voice = .5 + .5 * Math.sin(time * 2.1 + side * 9) * Math.sin(time * 1.3 - side * 5 + 1);
      const wobble = Math.abs(Math.sin(column * 12.99 + Math.floor(time / BEAT * 4) * 7.3));
      const shape = kick * (.95 * Math.exp(-side * side * 13) + drop) + snare * .8 * Math.exp(-((side - .55) ** 2) * 60)
        + hat * .55 * Math.exp(-((side - .97) ** 2) * 60) + voice * .55 * Math.exp(-((side - .36) ** 2) * 14);
      let goal = .14 + shape * (.66 + .66 * wobble) + .18 * wobble;
      if (input.over) {
        const angle = column / COLUMNS * Math.PI * 2;
        goal += .75 * Math.max(0, 1 - Math.hypot(input.x - Math.sin(angle) * 1.25, input.y + Math.cos(angle) * 1.25) / .55);
      }
      const rising = goal > data[column]!;
      speed[column]! += ((goal - data[column]!) * (rising ? 900 : 190) - speed[column]! * (rising ? 46 : 25)) * dt;
      data[column] = Math.max(.02, Math.min(1, data[column]! + speed[column]! * dt));
      const peak = COLUMNS + column;
      if (data[column]! >= data[peak]!) { data[peak] = data[column]!; fall[column] = -.35; }
      else { fall[column]! += 1.9 * dt; data[peak] = Math.max(0, data[peak]! - Math.max(0, fall[column]!) * dt); }
    }
    data[64] = kick;
  } };
}

const SIDES = 6;
const STRINGS = SIDES * 3;
const REACH = Array.from({ length: 3 }, (_, string) => 1.1 + string * .103);
// je saite: grundton, hüllkurve, oberton, hüllkurve; ab 72 die wirbel
export function strings(): FxSim {
  const data = slots();
  const energy = new Float32Array(STRINGS * 2);
  const due = new Float32Array(STRINGS).fill(-1);
  const pegs = Float32Array.from({ length: SIDES }, (_, peg) => peg * 1.3);
  let next = 1.75, lastX = 99, lastY = 99;
  const pluck = (string: number, force: number) => {
    energy[string * 2] = Math.min(1, energy[string * 2]! + force);
    energy[string * 2 + 1] = Math.min(1, energy[string * 2 + 1]! + force * (.3 + Math.random() * .7));
    pegs[Math.floor(string / 3)]! += force * .5;
  };
  const run = (time: number) => {
    const first = Math.floor(Math.random() * SIDES), way = Math.random() > .5 ? 1 : -1, chord = Math.random() > .55;
    for (let count = 0; count < (chord ? STRINGS : 12); count++) {
      const side = (first + way * (chord ? Math.floor(count / 3) : count) + SIDES * 4) % SIDES;
      due[side * 3 + count % 3] = time + count * (chord ? .035 : .12);
    }
    next = time + (chord ? 1.8 : 1.5) + Math.random() * .9;
  };
  return { data, step(dt, time, input) {
    if (time > next) run(time);
    const crossing = input.over && lastX < 50 && (input.x !== lastX || input.y !== lastY);
    for (let string = 0; string < STRINGS; string++) {
      const side = Math.floor(string / 3), row = string % 3, reach = REACH[row]!;
      if (due[string]! >= 0 && time > due[string]!) { due[string] = -1; pluck(string, .75 + Math.random() * .25); }
      if (crossing) {
        const angle = side * Math.PI / 3, cos = Math.cos(angle), sin = Math.sin(angle);
        const now = input.x * cos + input.y * sin, before = lastX * cos + lastY * sin;
        if ((now - reach) * (before - reach) < 0 && Math.abs(input.y * cos - input.x * sin) < reach * .56) pluck(string, .8);
      }
      const at = string * 4;
      energy[string * 2]! *= Math.exp(-dt * (1.05 + row * .3));
      energy[string * 2 + 1]! *= Math.exp(-dt * 3.2);
      const low = energy[string * 2]! * .078, high = energy[string * 2 + 1]! * .022;
      data[at] = low * Math.sin(time * (52 + row * 13) + side);
      data[at + 1] = low;
      data[at + 2] = high * Math.sin(time * (97 + row * 21));
      data[at + 3] = high;
    }
    for (let peg = 0; peg < SIDES; peg++) data[72 + peg]! += (pegs[peg]! - data[72 + peg]!) * Math.min(1, dt * 9);
    lastX = input.over ? input.x : 99;
    lastY = input.over ? input.y : 99;
  } };
}
