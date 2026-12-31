import { pinLook } from "../../friends/achievements/families";
import type { AchievementId } from "../../friends/achievements/achievements";
import { DATA_SLOTS, warmFx, type FxScene, type FxSim } from "../engine";
import { PIN } from "./pinShader";

interface TrayPin { x: number; y: number; vx: number; vy: number; a: number; va: number; lean: number; vl: number; metal: number }
export interface PinTray { sim: () => FxSim; pins: TrayPin[]; radius: number }
export const TRAY_COLUMNS = 3;

export function pinTray(ids: readonly AchievementId[], radius: number): PinTray {
  const pins: TrayPin[] = ids.slice(0, 9).map((id, index) => ({ metal: pinLook(id).metal, x: ((index * 7) % 9 - 4) / 4.6, y: 1.4 + index * .5, vx: 0, vy: 0, a: (index * 1.7) % 1.2 - .6, va: 0, lean: 0, vl: 0 }));
  const data = new Float32Array(DATA_SLOTS * 4);
  data.fill(99);
  const reach = radius * .94;
  let placed = false;
  let held: TrayPin | undefined;
  const step: FxSim["step"] = (dt, _time, input) => {
    const wall = input.aspect - radius;
    if (!placed && input.aspect > 1.2) { placed = true; for (const pin of pins) pin.x *= wall; }
    if (!input.down || !input.over) held = undefined;
    else held ??= pins.find((pin) => Math.hypot(pin.x - input.x, pin.y - input.y) < radius);
    for (const pin of pins) {
      pin.vy -= 7.5 * dt;
      if (pin === held) { pin.vx = (input.x - pin.x) * 16; pin.vy = (input.y - pin.y) * 16; }
      else if (input.over) {
        const dx = pin.x - input.x, dy = pin.y - input.y;
        const near = Math.exp(-(dx * dx + dy * dy) / (radius * radius * 1.8));
        pin.vx += input.vx * near * dt * 9;
        pin.vy += (input.vy * 9 + Math.abs(input.vx) * 3) * near * dt;
        pin.vl += input.vx * near * dt * 22;
      }
      const speed = Math.hypot(pin.vx, pin.vy);
      if (speed > 9) { pin.vx *= 9 / speed; pin.vy *= 9 / speed; }
      pin.x += pin.vx * dt;
      pin.y += pin.vy * dt;
      if (pin.y < reach - .97) {
        pin.y = reach - .97;
        pin.va += (-pin.vx / radius - pin.va) * Math.min(1, dt * 6);
        if (pin.vy < 0) pin.vy *= pin.vy < -.6 ? -.34 : 0;
        pin.vx *= 1 - 3.5 * dt;
      }
      if (Math.abs(pin.x) > wall) { pin.x = Math.sign(pin.x) * wall; pin.vx *= -.45; }
      // unten schwer: pendelt sich auf
      pin.va += (-Math.sin(pin.a) * 34 - pin.va * 4.2) * dt;
      pin.a += pin.va * dt;
      pin.vl += (-pin.lean * 40 - pin.vl * 4 + pin.vx * 5) * dt;
      pin.lean += pin.vl * dt;
    }
    for (let pass = 0; pass < 5; pass++) for (let a = 0; a < pins.length; a++) for (let b = a + 1; b < pins.length; b++) {
      const one = pins[a]!, two = pins[b]!;
      const dx = two.x - one.x, dy = two.y - one.y, gap = Math.hypot(dx, dy) || .001;
      if (gap >= reach * 2) continue;
      const nx = dx / gap, ny = dy / gap, fix = (reach * 2 - gap) / 2;
      one.x -= nx * fix; one.y -= ny * fix; two.x += nx * fix; two.y += ny * fix;
      const closing = (one.vx - two.vx) * nx + (one.vy - two.vy) * ny;
      if (closing > 0) {
        const hit = closing * (closing > .5 ? .68 : .5);
        one.vx -= hit * nx; one.vy -= hit * ny; two.vx += hit * nx; two.vy += hit * ny;
        const slip = closing < .3 ? 0 : ((one.vx - two.vx) * -ny + (one.vy - two.vy) * nx) * .10 / radius;
        one.va -= slip; two.va -= slip;
      }
    }
    pins.forEach((pin, index) => {
      pin.x = Math.max(-wall, Math.min(wall, pin.x));
      pin.y = Math.max(reach - .97, pin.y);
      const at = index * 4;
      data[at] = pin.x;
      data[at + 1] = pin.y;
      data[at + 2] = pin.a;
      data[at + 3] = Math.max(-1.2, Math.min(1.2, pin.lean)) + 2 + pin.metal * 8;
    });
  };
  return { pins, radius, sim: () => ({ data, step }) };
}

/** uParams: pin radius, how many, atlas rows. */
const PAINT = `${PIN}
vec4 paint(vec2 p){ vec4 c = vec4(0); float R = uParams.x, dark_ = 0.; int count = int(uParams.y);
  for (int i = 0; i < count; i++) { vec4 d = uData[i]; vec2 v = (p - d.xy) / R; if (dot(v, v) > 1.5) continue;
    float metal_ = floor(d.w / 8.), lean = d.w - metal_ * 8. - 2.; vec4 at = vec4(float(i % ${TRAY_COLUMNS}), uParams.z - 1. - float(i / ${TRAY_COLUMNS}), 1., 1.) / vec2(${TRAY_COLUMNS}., uParams.z).xyxy; vec2 tilt = vec2(lean + d.x * .10, d.y * -.12);
    if (c.a < .99) c = over(c, pin(v, tilt, d.z, metal_, at, 1.12, uPx * R));
    dark_ = max(dark_, pinShade(v + vec2(-.03, .09), tilt, d.z, at, 1.12, uPx * R)); }
  return over(c, vec4(vec3(0), dark_ * mix(.22, .42, uDark))); }`;

export const trayScene = (tray: PinTray): FxScene => ({ extent: 1, warm: 1, minScale: 2, fps: 50, sim: tray.sim, paint: PAINT });
export const warmTray = () => warmFx(PAINT);
