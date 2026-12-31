import { DATA_SLOTS, type FxScene, type FxSim } from "../engine";
import { PIN } from "./pinShader";

export const LIVE_EXTENT = 1.12;

const balance = (push = 0) => (): FxSim => {
  const data = new Float32Array(DATA_SLOTS * 4);
  let ax = 0, ay = 0, vx = 0, vy = 0, spun = 0, spin = push, was = false;
  const phase = Math.random() * 6;
  return { data, step(dt, time, input) {
    const goalX = input.over ? input.x * .55 : Math.sin(time * .7 + phase) * .22;
    const goalY = input.over ? input.y * .48 : Math.cos(time * .55 + phase) * .13;
    vx += ((goalX - ax) * 58 - vx * 7) * dt;
    vy += ((goalY - ay) * 58 - vy * 7) * dt;
    ax += vx * dt;
    ay += vy * dt;
    if (input.over && !was) spin += Math.max(-9, Math.min(9, input.vx * 1.4));
    if (input.down && input.over) spin += 60 * dt * (input.x < 0 ? -1 : 1);
    was = input.over;
    spin *= Math.exp(-dt * .9);
    // läuft auf der vorderseite aus
    if (Math.abs(spin) < 5) spin += (-Math.sin(spun / 2) * 30 - spin * 2.6) * dt;
    spun += spin * dt;
    if (Math.abs(spun) > Math.PI * 2) spun -= Math.sign(spun) * Math.PI * 2;
    data[0] = ax + spun;
    data[1] = ay;
  } };
};

/** uParams.x: metal. */
export const PIN_LIVE: FxScene = { extent: LIVE_EXTENT, minScale: 2, fps: 40, sim: balance(), paint: `${PIN}
vec4 paint(vec2 p){ vec2 tilt = uData[0].xy; vec4 at = vec4(0, 0, 1, 1); vec4 c = pin(p, tilt, 0., uParams.x, at, uExtent, uPx); if (c.a > .995) return c; float sh = pinShade(p + vec2(-.02, .06), tilt, 0., at, uExtent, uPx) * mix(.26, .42, uDark); return over(c, vec4(vec3(0), sh)); }` };
export const PIN_WON: FxScene = { ...PIN_LIVE, fps: 60, warm: 1, sim: balance(22) };
