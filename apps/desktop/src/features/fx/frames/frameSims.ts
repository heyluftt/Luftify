import { DATA_SLOTS, type FxInput, type FxSim } from "../engine";

const TAU = Math.PI * 2;
const wrap = (angle: number) => { const turned = (angle + Math.PI) % TAU; return (turned < 0 ? turned + TAU : turned) - Math.PI; };
const slots = () => new Float32Array(DATA_SLOTS * 4);
// schubs vom mauszeiger, am kreis entlang
const flick = (angle: number, input: FxInput) => {
  if (!input.over) return 0;
  const near = Math.max(0, 1 - Math.hypot(input.x - Math.cos(angle) * 1.1, input.y - Math.sin(angle) * 1.1) / .5);
  return near * (-Math.sin(angle) * input.vx + Math.cos(angle) * input.vy);
};

const BARS = 40;
// höhen zuerst, spitzen ab slot 16
export function equalizer(): FxSim {
  const data = slots();
  const speed = new Float32Array(BARS);
  const fall = new Float32Array(BARS);
  return { data, step(dt, time) {
    const beat = Math.exp(-((time * 1.85) % 1) * 5);
    const off = Math.exp(-((time * 3.7 + .5) % 1) * 7);
    for (let bar = 0; bar < BARS; bar++) {
      const side = Math.min(bar, BARS - bar) / (BARS / 2);
      const goal = .08 + beat * .85 * Math.exp(-side * side * 14) + off * .55 * Math.exp(-((side - .8) ** 2) * 26)
        + .3 * Math.max(0, Math.sin(time * 2.3 + bar * 1.7) * Math.sin(time * 3.1 - bar * .9));
      speed[bar]! += ((goal - data[bar]!) * 420 - speed[bar]! * 20) * dt;
      data[bar] = Math.max(.02, data[bar]! + speed[bar]! * dt);
      const peak = 64 + bar;
      if (data[bar]! >= data[peak]!) { data[peak] = data[bar]!; fall[bar] = 0; }
      else { fall[bar]! += 2.6 * dt; data[peak]! -= fall[bar]! * dt; }
    }
  } };
}

const POINTS = 40;
export function strings(): FxSim {
  const data = slots();
  const speed = new Float32Array(POINTS * 3);
  const next = [.1, .5, .9];
  return { data, step(dt, time, input) {
    for (let string = 0; string < 3; string++) {
      const from = string * POINTS;
      if (time > next[string]!) {
        next[string] = time + 1.1 + Math.random() * 1.6;
        const at = Math.random() * POINTS;
        const push = (Math.random() > .5 ? 1 : -1) * (3 + Math.random() * 2.4);
        for (let point = 0; point < POINTS; point++) {
          const gap = Math.min(Math.abs(point - at), POINTS - Math.abs(point - at));
          speed[from + point]! += push * Math.exp(-gap * gap / 7);
        }
      }
      const pull = 900 * (1 + string * .35);
      let mean = 0;
      for (let point = 0; point < POINTS; point++) {
        const here = data[from + point]!;
        const bend = data[from + (point + 1) % POINTS]! + data[from + (point + POINTS - 1) % POINTS]! - 2 * here;
        const angle = point / POINTS * TAU;
        speed[from + point]! += (bend * pull - here * 26 - speed[from + point]! * 1.5 + flick(angle, input) * 14) * dt;
        mean += speed[from + point]!;
      }
      mean /= POINTS;
      for (let point = 0; point < POINTS; point++) {
        speed[from + point]! -= mean * .5;
        data[from + point] = Math.max(-1, Math.min(1, data[from + point]! + speed[from + point]! * dt));
      }
    }
  } };
}

const BALLS = 15;
const GAP = .168;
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
      angle[ball] = angle[ball]! + speed[ball]! * dt;
      roll[ball] = roll[ball]! + speed[ball]! * dt * 12;
    }
    for (let pass = 0; pass < 4; pass++) for (let ball = 0; ball < BALLS; ball++) {
      const other = (ball + 1) % BALLS;
      const apart = wrap(angle[other]! - angle[ball]! - (other ? 0 : 0));
      if (apart > -Math.PI * .2 && apart < GAP) {
        const fix = (GAP - apart) / 2;
        angle[ball]! -= fix;
        angle[other]! += fix;
        const closing = speed[ball]! - speed[other]!;
        if (closing > 0) { const hit = closing * .93; speed[ball]! -= hit; speed[other]! += hit; }
      }
    }
    for (let ball = 0; ball < BALLS; ball++) data.set([Math.cos(angle[ball]!), Math.sin(angle[ball]!), roll[ball]!, speed[ball]!], ball * 4);
  } };
}

const DROPS = 11;
export function mercury(): FxSim {
  const data = slots();
  const drops = Array.from({ length: DROPS }, (_, index) => ({ a: index / DROPS * TAU, v: 0, out: 0, vo: 0, r: .075 + (index * 37 % 11) / 11 * .07 }));
  return { data, step(dt, time, input) {
    const down = Math.sin(time * .31) * 2.4 + time * .22;
    for (const [index, drop] of drops.entries()) {
      let force = -Math.sin(drop.a - down) * 1.5 - drop.v * .55 + flick(drop.a, input) * 8;
      for (const other of drops) if (other !== drop) {
        const apart = wrap(other.a - drop.a);
        const reach = (drop.r + other.r) * 1.05;
        const gap = Math.abs(apart);
        if (gap < reach) force -= Math.sign(apart || 1) * (reach - gap) * 90;
        else if (gap < reach * 2.1) force += Math.sign(apart) * (reach * 2.1 - gap) * 5;
      }
      drop.v += force * dt;
      drop.a = wrap(drop.a + drop.v * dt);
      drop.vo += ((drop.v * drop.v * .012 + Math.sin(time * 2.1 + index * 2) * .012 - drop.out) * 130 - drop.vo * 5) * dt;
      drop.out = Math.max(-.02, Math.min(.12, drop.out + drop.vo * dt));
      const radius = 1.09 + drop.r * .35 + drop.out;
      data.set([Math.cos(drop.a) * radius, Math.sin(drop.a) * radius, drop.r, Math.min(1, Math.abs(drop.v) * .3)], index * 4);
    }
  } };
}
