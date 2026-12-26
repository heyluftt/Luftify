import { DATA_SLOTS, type FxSim } from "../engine";

const slots = () => new Float32Array(DATA_SLOTS * 4);
const between = (from: number, to: number) => from + Math.random() * (to - from);

// slot 0 zeiger und stärke, slot 1 neigung
export function drift(): FxSim {
  const data = slots();
  return { data, step(dt, _time, input) {
    const ease = 1 - Math.exp(-dt * 3.2);
    if (input.over) { data[0]! += (input.x - data[0]!) * (1 - Math.exp(-dt * 9)); data[1]! += (input.y - data[1]!) * (1 - Math.exp(-dt * 9)); }
    data[2]! += ((input.over ? 1 : 0) - data[2]!) * ease;
    data[4]! += ((input.over ? input.x / input.aspect : 0) - data[4]!) * ease;
    data[5]! += ((input.over ? input.y : 0) - data[5]!) * ease;
  } };
}

const PETALS = 20;
export function petals(): FxSim {
  const data = slots();
  const all = Array.from({ length: PETALS }, (_, index) => ({ x: between(-1, 1), y: between(-1.2, 1.2), vx: 0, vy: 0, a: between(0, 6), flip: between(0, 6), swing: between(0, 6), far: (index % 5) / 4, sideways: false }));
  return { data, step(dt, time, input) {
    const wind = .10 + .16 * Math.sin(time * .35) + .08 * Math.sin(time * .9);
    for (const [index, petal] of all.entries()) {
      const near = 1 - petal.far * .55;
      const push = input.over ? Math.exp(-((petal.x * input.aspect - input.x) ** 2 + (petal.y - input.y) ** 2) / .22) : 0;
      petal.swing += dt * (1.9 - petal.far * .6);
      const lift = Math.cos(petal.swing);
      petal.vx += ((wind + lift * .34) * near - petal.vx) * dt * 2.6 + push * input.vx * dt * 2.4;
      petal.vy += ((-.34 + Math.abs(lift) * .20) * near - petal.vy) * dt * 2.6 + push * (input.vy + 1) * dt * 2.4;
      petal.x += petal.vx * dt / input.aspect;
      petal.y += petal.vy * dt;
      petal.a += (petal.vx * 1.5 + lift * .5) * dt;
      petal.flip += (.7 + Math.hypot(petal.vx, petal.vy) * 2.2) * dt;
      if (petal.y < -1.3 || petal.y > 1.6) { petal.y = 1.3; petal.x = between(-1.15, .95); petal.vy = 0; }
      if (petal.x > 1.2) petal.x = -1.2;
      if (petal.x < -1.25) petal.x = 1.15;
      data.set([petal.x * input.aspect, petal.y, petal.a, petal.flip], index * 4);
    }
  } };
}

const SPHERES = 11;
export function spheres(): FxSim {
  const data = slots();
  const all = Array.from({ length: SPHERES }, (_, index) => ({ x: 0, y: between(-.4, 2.2), vx: between(-.6, .6), vy: 0, r: [.40, .30, .24, .34, .19, .27, .15, .21, .31, .17, .24][index]!, set: false }));
  let kick = 6;
  return { data, step(dt, time, input) {
    const wall = Math.max(.6, input.aspect);
    const tilt = Math.sin(time * .33) * 1.5;
    if (time > kick) { kick = time + between(7, 11); for (const ball of all) { ball.vy += between(1.2, 2.9); ball.vx += between(-1.2, 1.2); } }
    for (const ball of all) {
      if (!ball.set) { ball.x = between(-.9, .9) * wall; ball.set = true; }
      ball.vy -= 5.2 * dt;
      ball.vx += tilt * dt;
      if (input.over) {
        const dx = ball.x - input.x, dy = ball.y - input.y, gap = Math.hypot(dx, dy) || .01, reach = ball.r + .16;
        if (gap < reach) { const hit = (reach - gap) * 46 * dt; ball.vx += dx / gap * hit * 3 + input.vx * dt * 9; ball.vy += dy / gap * hit * 3 + input.vy * dt * 9; }
      }
      ball.vx *= 1 - .22 * dt;
      ball.vy *= 1 - .22 * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.y < -1 + ball.r) { ball.y = -1 + ball.r; if (ball.vy < 0) ball.vy *= ball.vy < -.5 ? -.52 : 0; }
      if (Math.abs(ball.x) > wall - ball.r) { ball.x = Math.sign(ball.x) * (wall - ball.r); ball.vx *= -.55; }
    }
    for (let pass = 0; pass < 2; pass++) for (let a = 0; a < SPHERES; a++) for (let b = a + 1; b < SPHERES; b++) {
      const one = all[a]!, two = all[b]!;
      const dx = two.x - one.x, dy = two.y - one.y, gap = Math.hypot(dx, dy) || .001, reach = one.r + two.r;
      if (gap >= reach) continue;
      const nx = dx / gap, ny = dy / gap, m1 = one.r ** 2, m2 = two.r ** 2, share = m2 / (m1 + m2);
      one.x -= nx * (reach - gap) * share; one.y -= ny * (reach - gap) * share;
      two.x += nx * (reach - gap) * (1 - share); two.y += ny * (reach - gap) * (1 - share);
      const closing = (one.vx - two.vx) * nx + (one.vy - two.vy) * ny;
      if (closing > 0) { const hit = closing * 1.6 / (m1 + m2); one.vx -= hit * m2 * nx; one.vy -= hit * m2 * ny; two.vx += hit * m1 * nx; two.vy += hit * m1 * ny; }
    }
    for (const [index, ball] of all.entries()) data.set([ball.x, ball.y, ball.r, index], index * 4);
  } };
}

const DROPS = 26;
export function rain(): FxSim {
  const data = slots();
  const fresh = () => ({ x: between(-1, 1), y: between(-.9, 1.1), r: between(.035, .095), v: 0, hold: between(.5, 9), wob: between(0, 6) });
  const all = Array.from({ length: DROPS }, fresh);
  return { data, step(dt, time, input) {
    for (const drop of all) {
      drop.r += dt * .0035;
      drop.hold -= dt * (.4 + drop.r * 14);
      const goal = drop.hold < 0 ? (.25 + drop.r * 11) * (Math.sin(time * 2.1 + drop.wob) > -.55 ? 1 : .08) : 0;
      drop.v += (goal - drop.v) * dt * 6;
      drop.y -= drop.v * dt;
      drop.x += Math.sin(drop.y * 7 + drop.wob) * drop.v * .055 * dt;
      if (drop.v > .1) drop.r -= dt * .006;
      if (input.over && Math.hypot(drop.x * input.aspect - input.x, drop.y - input.y) < .22) drop.hold = -1;
    }
    for (const one of all) for (const two of all) {
      if (one === two || one.r < two.r) continue;
      if (Math.hypot((one.x - two.x) * input.aspect, one.y - two.y) < (one.r + two.r) * .85) {
        one.r = Math.min(.15, Math.hypot(one.r, two.r));
        one.hold = Math.min(one.hold, .3);
        Object.assign(two, fresh(), { y: between(-.7, 1.05), r: .012 });
      }
    }
    for (const [index, drop] of all.entries()) {
      if (drop.y < -1.2 || drop.r < .01) Object.assign(drop, fresh(), { y: 1.08, r: between(.03, .06) });
      data.set([drop.x * input.aspect, drop.y, drop.r, Math.min(1, drop.v)], index * 4);
    }
  } };
}

const PUFFS = 26;
export function smoke(): FxSim {
  const data = slots();
  const all = Array.from({ length: PUFFS }, (_, index) => ({ x: 0, y: 0, vx: 0, vy: 0, age: index / PUFFS * 7, hue: index % 2 }));
  return { data, step(dt, time, input) {
    const wide = input.aspect;
    for (const [index, puff] of all.entries()) {
      puff.age += dt;
      if (puff.age > 7 || (!puff.x && !puff.y)) {
        if (puff.age > 7) puff.age = 0;
        const side = index % 2 ? 1 : -1;
        puff.x = side * wide * (.55 + .12 * Math.sin(time * .5 + side)) + between(-.1, .1);
        puff.y = -1.05 + between(-.05, .1);
        puff.vx = -side * between(.25, .5);
        puff.vy = between(.45, .75);
      }
      let fx = 0, fy = 0;
      for (let whirl = 0; whirl < 4; whirl++) {
        const cx = Math.sin(time * .23 + whirl * 1.7) * wide * .75, cy = Math.cos(time * .31 + whirl * 2.3) * .5;
        const dx = puff.x - cx, dy = puff.y - cy, near = Math.exp(-(dx * dx + dy * dy) / .5) * (whirl % 2 ? 1 : -1);
        fx += -dy * near * 1.9; fy += dx * near * 1.9;
      }
      const touch = input.over ? Math.exp(-((puff.x - input.x) ** 2 + (puff.y - input.y) ** 2) / .16) : 0;
      puff.vx += (fx - puff.vx * .55) * dt + touch * input.vx * dt * 3.4;
      puff.vy += (fy + .12 - puff.vy * .55) * dt + touch * input.vy * dt * 3.4;
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      const life = puff.age / 7;
      data.set([puff.x, puff.y, .24 + life * .55, Math.min(1, life * 8) * (1 - life) ** 1.3 * (puff.hue ? 1 : -1)], index * 4);
    }
  } };
}
