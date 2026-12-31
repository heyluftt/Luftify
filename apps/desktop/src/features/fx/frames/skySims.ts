import type { FxInput, FxSim } from "../engine";
import { TAU, flick, slots, wrap } from "./simTools";

const lean = (value: number, over: boolean) => over ? Math.max(-1, Math.min(1, value / 1.4)) : 0;
const smooth = (from: number, to: number, x: number) => { const k = Math.max(0, Math.min(1, (x - from) / (to - from))); return k * k * (3 - 2 * k); };

export function saturn(): FxSim {
  const data = slots();
  let tilt = .42, tiltV = 0, open = .36, openV = 0, spin = 0, extra = 0, next = 8, wave = 0, waveAt = 0;
  return { data, step(dt, time, input) {
    if (time > next) { next = time + 9 + Math.random() * 5; tiltV += .5; openV -= .42; wave = 1; waveAt = 2.6; }
    tiltV += ((.42 + Math.sin(time * .33) * .05 - lean(input.x, input.over) * .20 - tilt) * 22 - tiltV * 2.6) * dt;
    openV += ((.36 + Math.sin(time * .21 + 1) * .035 - lean(input.y, input.over) * .11 - open) * 22 - openV * 2.6) * dt;
    tilt += tiltV * dt;
    open = Math.max(.12, Math.min(.46, open + openV * dt));
    extra = (extra + (input.over ? Math.hypot(input.vx, input.vy) * dt * .5 : 0)) * Math.exp(-dt * 1.2);
    spin += dt * (.42 + extra);
    wave *= Math.exp(-dt * .55);
    waveAt += dt * 3.1;
    data.set([tilt, open, spin, 2.3 + Math.sin(time * .27) * .5 + (tilt - .42) * 5], 0);
    const b = time * .62 + 2.1, c = time * 1.05 + 4, flat = open * .62;
    const x = Math.cos(b) * 1.455, y = Math.sin(b) * 1.455;
    data.set([x, y * flat + x * .1, -y * Math.sqrt(1 - flat * flat), .098], 4);
    data.set([Math.cos(c) * 1.372, Math.sin(c) * 1.372 * open, -Math.sin(c) * 1.372, .036], 8);
    data.set([c, 0, waveAt, wave], 12);
  } };
}

const CHUNKS = 7;
export function comet(): FxSim {
  const data = slots();
  const chunks = Array.from({ length: CHUNKS }, (_, index) => ({ lag: .3 + index * .42, off: Math.sin(index * 2.4) * .035 + .02, size: .013 + (index % 3) * .005, life: 1 - index * .11, speed: .16 + index % 3 * .05 }));
  let head = -.6, burst = 0, extra = 0, flow = 0, next = 6, fresh = 0;
  return { data, step(dt, time, input) {
    extra = (extra + flick(head, input) * dt * 5) * Math.exp(-dt * 1.1);
    const near = .5 + .5 * Math.cos(head - 3.9);
    head = wrap(head + dt * (.62 + near * .62 + Math.max(-.5, Math.min(3, extra))));
    if (time > next && near > .8) { next = time + 7; burst = 1; fresh = CHUNKS; }
    burst *= Math.exp(-dt * .75);
    flow += dt * (1 + near * .5 + burst * .8);
    for (const [index, chunk] of chunks.entries()) {
      chunk.lag += chunk.speed * dt;
      chunk.off += dt * .008;
      chunk.life -= dt * .17;
      if (chunk.life <= 0 && (fresh > 0 || index % 2)) {
        fresh--;
        Object.assign(chunk, { lag: .06, off: (Math.random() - .5) * .10, size: .012 + Math.random() * .012, life: 1, speed: .18 + Math.random() * .42 });
      }
      data.set([chunk.lag, chunk.off, chunk.size, Math.max(0, chunk.life)], 4 + index * 4);
    }
    data.set([head, burst, near, flow], 0);
  } };
}

const RAYS = 7;
export function eclipse(): FxSim {
  const data = slots();
  const rays = Array.from({ length: RAYS }, (_, index) => ({ a: index / RAYS * TAU + Math.sin(index * 5.1) * .28, long: .32 + (index * 37 % 11) / 11 * .27, wide: .20 + (index * 23 % 7) / 7 * .14 }));
  const loops = [.35, 2.05, 3.5, 5.2].map((a, index) => ({ a, size: .046 + index % 3 * .012, age: index * 3.1, span: 11 + index * 1.7, bend: (index % 2 ? 1 : -1) * .3 }));
  let at = 2.35, clock = 1.2, held = 0;
  return { data, step(dt, time, input: FxInput) {
    const touch = input.over && Math.hypot(input.x, input.y) > .55;
    held += ((touch ? 1 : 0) - held) * Math.min(1, dt * 5);
    if (touch) at += wrap(Math.atan2(input.y, input.x) - at) * Math.min(1, dt * 7);
    clock += dt;
    if (clock > 11) { clock = 0; if (!touch) at = wrap(at + 1.6 + Math.random() * 3); }
    // erst perlen, dann der eine stein
    const beads = Math.max(smooth(1, 2.6, clock) * smooth(6.6, 5.2, clock), held);
    const gem = Math.max(smooth(2.7, 3.5, clock) * smooth(6.4, 4.2, clock), held * .85);
    data.set([at, .10 + .75 * (1 - smooth(1, 3.4, clock)) * (1 - held), beads, gem * (.93 + .07 * Math.sin(time * 5.3))], 0);
    for (const [index, ray] of rays.entries()) data.set([ray.a + Math.sin(time * .11 + index * 1.9) * .10, ray.long * (1 + .16 * Math.sin(time * .37 + index * 2.3)), ray.wide, .75 + .25 * Math.sin(time * .5 + index * 1.3)], 4 + index * 4);
    for (const [index, loop] of loops.entries()) {
      loop.age += dt;
      if (loop.age > loop.span) { loop.age = 0; loop.a = wrap(loop.a + 1 + Math.random() * 1.2); loop.size = .042 + Math.random() * .03; }
      const k = loop.age / loop.span;
      data.set([loop.a, loop.size * (.35 + .75 * smooth(0, .6, k)), smooth(0, .15, k) * smooth(1, .75, k), loop.bend], 32 + index * 4);
    }
  } };
}

export function horizon(): FxSim {
  const data = slots();
  let tilt = .2, tiltV = 0, flow = 0, extra = 0, lift = 0, liftV = 0, clock = 3.2, at = 1;
  return { data, step(dt, time, input) {
    tiltV += ((.2 + Math.sin(time * .19) * .06 - lean(input.x, input.over) * .22 - tilt) * 16 - tiltV * 3) * dt;
    liftV += ((Math.sin(time * .26) * .15 - lean(input.y, input.over) - lift) * 16 - liftV * 3) * dt;
    tilt += tiltV * dt;
    lift += liftV * dt;
    extra = (extra + (input.over ? Math.hypot(input.vx, input.vy) * dt * .6 : 0)) * Math.exp(-dt);
    flow += dt * (1.1 + Math.min(3, extra));
    clock += dt;
    if (clock > 9) { clock = 0; at = Math.random() * TAU; }
    const k = clock / 4.2;
    data.set([tilt, .34 - lift * .06, .755 + lift * .10, 0], 0);
    data.set([at + flow * .5, 1.44 - .44 * smooth(0, .7, k), 1.48 - .46 * smooth(.35, 1, k), k < 1 ? smooth(0, .12, k) * smooth(1, .8, k) : 0], 4);
    data.set([flow, 0, 0, 0], 8);
  } };
}
