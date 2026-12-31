import type { Metal } from "../../friends/achievements/families";
import { GLASS, OUTLINE, type PinMaps } from "./pinMaps";

type Color = [number, number, number];
const sat = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;
const step = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ORES: Record<Metal, Color> = { 1: [.8, .42, .235], 2: [.8, .85, .93], 3: [1, .72, .28], 4: [1, .72, .28], 5: [.93, .93, 1] };
const rainbow = (t: number, part: number) => .5 + .5 * Math.cos(Math.PI * 2 * (t + part / 3));

const lamp = (x: number, y: number) => step(.34, .62, y) * step(-.8, -.45, x) * step(.38, .1, x) + .55 * step(.5, .62, x) * step(.8, .7, x) * step(-.5, 0, y);
const room = (x: number, y: number) => {
  const h = y - .25 * x;
  return (.2 + .62 * step(-.55, .75, h)) * mix(.42, 1, step(0, .22, Math.abs(h + .1))) + .16 * step(-.4, -.8, h) + 1.35 * lamp(x, y);
};

const gloss = (x: number, y: number) => step(.36, .44, y) * step(-.74, -.64, x) * step(.22, .12, x) * mix(.55, 1, step(.36, .8, y)) + .5 * step(.5, .55, x) * step(.7, .64, x) * step(-.5, .1, y);

// pinShader ohne grafikkarte, nur vorne
export function shadePin({ size, extent, paint, form }: PinMaps, metal: Metal, target: number, small: boolean): ImageData {
  const every = size / target, px = size / 2 / extent, shadow = small ? 0 : .3;
  const out = new ImageData(target, target);
  const sum = new Float32Array(target * target * 4);
  const ore = ORES[metal];
  for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
    const at = (row * size + column) * 4;
    const cover = sat((form[at + 2]! / 255 - .5) * OUTLINE / 100 * px + .5);
    if (cover <= 0) continue;
    const qx = (column + .5 - size / 2) / px, qy = -(row + .5 - size / 2) / px;
    const gx = (form[at]! - 128) / 127, gy = (form[at + 1]! - 128) / 127, gz = Math.sqrt(Math.max(.04, 1 - gx * gx - gy * gy));
    const shade = paint[at + 3]! / 255, glass = sat((form[at + 3]! / 255 - .5) * GLASS / 100 * px + .5);
    const hue = qx * .35 + qy * .25;
    const light = (bend: number, lens: number) => {
      const x = gx * bend + qx * lens, y = gy * bend + qy * lens, size_ = Math.hypot(x, y, gz);
      return [x / size_, y / size_, gz / size_] as const;
    };
    const [mx, my, mz] = light(1, .1), e = mix(room(2 * mz * mx, 2 * mz * my), 1, small ? .5 : 0), hot = Math.pow(sat(e - 1), 1.5) * .75;
    const [sx, sy, sz] = light(.75, .3), rx = 2 * sz * sx, ry = 2 * sz * sy;
    const day = (.78 + .34 * sat(-.32 * sx + .52 * sy + .79 * sz)) * mix(.62, 1, shade), depth = 1 + (1 - shade) * 1.7, edge = Math.pow(1 - sat(sz), 3);
    const coat = gloss(rx, ry) * (.34 + .5 * edge) + room(rx, ry) * (.03 + .4 * edge);
    const rich = (Math.max(paint[at]!, paint[at + 1]!, paint[at + 2]!) - Math.min(paint[at]!, paint[at + 1]!, paint[at + 2]!)) / 255;
    const pearl = mix(.66, .2, sat(rich * 1.3));
    const gray = (.3 * paint[at]! + .59 * paint[at + 1]! + .11 * paint[at + 2]!) / 255 * day;
    const to = (Math.floor(row / every) * target + Math.floor(column / every)) * 4;
    for (let part = 0; part < 3; part++) {
      const tint = metal === 5 ? mix(ore[part]!, rainbow(hue + mx * .55 + my * .4, part), .62) * 1.12 : ore[part]!;
      const steel = tint * (e * 1.02 + .1) * mix(.45, 1, shade) + mix(tint, 1, .7) * hot;
      let color = Math.pow(paint[at + part]! / 255, depth) * day;
      if (metal === 5) color = mix(color, color * .6 + rainbow(hue + sx * .7 + sy * .5, part) * (.1 + .55 * gray), pearl);
      sum[to + part]! += Math.min(1, mix(steel, color + coat, glass)) * cover;
    }
    sum[to + 3]! += cover;
  }
  const each = every * every;
  for (let index = 0; index < target * target; index++) {
    const at = index * 4, a = sum[at + 3]! / each;
    let dark = 0;
    if (shadow && a < 1) {
      const x = Math.floor(((index % target) + .5) * every), y = Math.max(0, Math.floor((Math.floor(index / target) + .5 - target * .025) * every));
      dark = step(.36, .72, form[(y * size + x) * 4 + 2]! / 255) * shadow * (1 - a);
    }
    const all = a + dark;
    if (all <= 0) continue;
    for (let part = 0; part < 3; part++) out.data[at + part] = sum[at + part]! / each / all * 255;
    out.data[at + 3] = all * 255;
  }
  return out;
}

export function shadeMould({ size, extent, form }: PinMaps, target: number, night: boolean): ImageData {
  const every = size / target, px = size / 2 / extent, each = every * every;
  const out = new ImageData(target, target);
  const white = new Float32Array(target * target), black = new Float32Array(target * target);
  const [floor, lit, dark] = night ? [.075, .62, .7] : [.12, .9, .5];
  for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
    const at = (row * size + column) * 4;
    const inside = (form[at + 2]! / 255 - .5) * OUTLINE / 100;
    const cover = sat(inside * px + .5);
    const to = Math.floor(row / every) * target + Math.floor(column / every);
    const gx = (form[at]! - 128) / 127, gy = (form[at + 1]! - 128) / 127;
    if (cover > 0) {
      // eingedrückt, darum licht von unten
      const slope = (gx * .4 - gy * .9) * .8;
      const wall = 1 - step(0, .07, inside);
      white[to]! += cover * ((night ? floor : 0) + Math.max(0, slope) * lit * mix(.42, 1, wall));
      black[to]! += cover * ((night ? 0 : floor) + Math.max(0, -slope) * dark * mix(.5, 1, wall));
    } else if (gy < .3) white[to]! += step(-.03, -.004, inside) * (night ? .16 : .8) * sat(.3 - gy);
  }
  for (let index = 0; index < target * target; index++) {
    const w = Math.min(1, white[index]! / each), b = Math.min(1, black[index]! / each), all = w + b * (1 - w), at = index * 4;
    if (all <= 0) continue;
    out.data[at] = out.data[at + 1] = out.data[at + 2] = w / all * 255;
    out.data[at + 3] = all * 255;
  }
  return out;
}
