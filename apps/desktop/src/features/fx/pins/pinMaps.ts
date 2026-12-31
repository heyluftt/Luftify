import { pinLook } from "../../friends/achievements/families";
import type { AchievementId } from "../../friends/achievements/achievements";
import { distance, soften } from "./distance";
import { MOTIFS } from "./motifs";
import { LIFT_SCALE, Pen, type Fit } from "./pen";

// paint: farbe, tiefe. form: neigung x/y, umriss, glaskante
export interface PinMaps { size: number; extent: number; paint: Uint8ClampedArray; form: Uint8ClampedArray }

// einheiten je 0..1 in der karte
export const OUTLINE = 40, GLASS = 16;
const FILL = 97;

function draw(id: AchievementId, size: number, extent: number, small: boolean, fit: Fit) {
  const { family, stage, metal } = pinLook(id);
  const pen = new Pen(size, extent, metal, small, fit);
  MOTIFS[family](pen, stage);
  return pen;
}

const fits = new Map<string, Fit>();
// beim ersten mal langsam
export function fitOf(id: AchievementId, small: boolean): Fit {
  const known = fits.get(`${id}${small}`);
  if (known) return known;
  const size = 120, extent = 1.3;
  const pen = draw(id, size, extent, small, { x: 0, y: 0, zoom: 1 });
  const solid = pen.read("solid");
  let left = size, right = 0, top = size, bottom = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (solid[(y * size + x) * 4]! > 127) {
    left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  const made = { x: ((left + right) / 2 - size / 2) / pen.unit, y: ((top + bottom) / 2 - size / 2) / pen.unit, zoom: FILL * 2 * pen.unit / Math.max(right - left, bottom - top) };
  fits.set(`${id}${small}`, made);
  return made;
}

const sat = (x: number) => Math.max(0, Math.min(1, x));
const round = (x: number) => Math.sqrt(1 - (1 - sat(x)) ** 2);

function facet(x: number, y: number, r: number) {
  const far = Math.hypot(x, y) / r;
  if (far > 1) return null;
  if (far < .46) return [0, 0, .94] as const;
  const outer = far > .76;
  const sector = Math.PI / 4;
  const angle = (Math.floor(Math.atan2(y, x) / sector + (outer ? .5 : 0)) + (outer ? 0 : .5)) * sector;
  const steep = outer ? .62 : .36;
  const glow = .58 + .58 * Math.abs(Math.sin(angle * 2.3 + (outer ? 1 : 3)));
  return [Math.cos(angle) * steep, Math.sin(angle) * steep, glow] as const;
}

export function pinMaps(id: AchievementId, size: number, { extent = 1.12, small = false } = {}): PinMaps {
  const fit = fitOf(id, small);
  const pen = draw(id, size, extent, small, fit);
  const { unit } = pen;
  const count = size * size;
  const color = pen.read("paint");
  const outline = distance(pen.read("solid"), size), glass = distance(pen.read("glaze"), size);
  const lift = pen.read("lift"), raised = new Float32Array(count);
  for (let index = 0; index < count; index++) raised[index] = lift[index * 4]! * LIFT_SCALE;
  const lifted = soften(raised, size, unit * .5);
  const height = new Float32Array(count);
  const wall = small ? 7 : 4.6;
  // nur die punkte rund um eine stelle
  const near = (x: number, y: number, r: number, visit: (index: number, dx: number, dy: number) => void) => {
    const left = (x - fit.x) * unit + size / 2, top = (y - fit.y) * unit + size / 2, wide = r * unit + 1;
    for (let row = Math.max(0, Math.floor(top - wide)); row <= Math.min(size - 1, top + wide); row++)
      for (let column = Math.max(0, Math.floor(left - wide)); column <= Math.min(size - 1, left + wide); column++)
        visit(row * size + column, (column + .5 - left) / unit, (row + .5 - top) / unit);
  };
  for (let index = 0; index < count; index++) {
    const inside = glass[index]! / unit;
    height[index] = lifted[index]! + (inside > 0 ? 3.1 * round(inside / 20) : 3.4 * round(Math.min(-inside, outline[index]! / unit) / wall));
  }
  for (const { x, y, from, to, period, depth } of pen.ripples) near(x, y, to, (index, dx, dy) => {
    const r = Math.hypot(dx, dy);
    if (r > from && r < to && glass[index]! > 0) height[index]! += Math.sin(r / period * Math.PI * 2) * depth;
  });
  for (const { x, y, r, cut } of pen.domes) if (!cut) near(x, y, r, (index, dx, dy) => {
    const far = (dx * dx + dy * dy) / (r * r);
    if (far < 1) height[index]! += r * .8 * Math.sqrt(1 - far);
  });
  const smooth = soften(height, size, unit * .35), hollow = soften(height, size, unit * 3.4);
  const paint = new Uint8ClampedArray(count * 4), form = new Uint8ClampedArray(count * 4);
  for (let index = 0; index < count; index++) {
    const x = index % size, at = index * 4;
    let dx = (smooth[index + (x < size - 1 ? 1 : 0)]! - smooth[index - (x ? 1 : 0)]!) * unit / 2;
    let dy = (smooth[Math.min(count - 1, index + size)]! - smooth[Math.max(0, index - size)]!) * unit / 2;
    const steep = Math.hypot(dx, dy), calm = 1 / Math.sqrt(1 + steep * steep);
    dx *= -calm; dy *= calm;
    const inside = glass[index]! / unit;
    const shade = Math.exp(-Math.max(0, hollow[index]! - height[index]!) * .3) * (inside > 0 ? .68 + .32 * sat(inside / 9) : 1);
    paint[at] = color[at]!;
    paint[at + 1] = color[at + 1]!;
    paint[at + 2] = color[at + 2]!;
    paint[at + 3] = shade * 255;
    form[at] = dx * 127 + 128;
    form[at + 1] = dy * 127 + 128;
    form[at + 2] = (.5 + outline[index]! / unit / OUTLINE * fit.zoom) * 255;
    form[at + 3] = (.5 + inside / GLASS * fit.zoom) * 255;
  }
  for (const { x, y, r, cut } of pen.domes) if (cut) near(x, y, r, (index, dx, dy) => {
    const cutAt = facet(dx, dy, r);
    if (!cutAt) return;
    const at = index * 4;
    form[at] = cutAt[0] * 127 + 128;
    form[at + 1] = -cutAt[1] * 127 + 128;
    for (let one = 0; one < 3; one++) paint[at + one]! *= cutAt[2];
    paint[at + 3] = 255;
  });
  return { size, extent, paint, form };
}

// links farbe, rechts form
export function sheetOf(maps: readonly PinMaps[], columns = 1): ImageData {
  const { size } = maps[0]!;
  const width = size * 2 * columns, height = size * Math.ceil(maps.length / columns);
  const data = new Uint8ClampedArray(width * height * 4);
  maps.forEach((map, index) => {
    const left = index % columns * size * 2, top = Math.floor(index / columns) * size;
    for (let y = 0; y < size; y++) for (const [part, shift] of [[map.paint, 0], [map.form, size]] as const)
      data.set(part.subarray(y * size * 4, (y + 1) * size * 4), ((top + y) * width + left + shift) * 4);
  });
  return new ImageData(data, width, height);
}
