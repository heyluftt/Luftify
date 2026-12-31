import type { Metal } from "../../friends/achievements/families";

export interface Dome { x: number; y: number; r: number; cut: boolean }
export interface Ripple { x: number; y: number; from: number; to: number; period: number; depth: number }
interface Look { rim?: number; line?: number; lift?: number }
export type Glaze = string | readonly [top: string, bottom: string];

export interface Fit { x: number; y: number; zoom: number }

const LAYERS = ["solid", "glaze", "paint", "lift"] as const;
type Layer = (typeof LAYERS)[number];
const LIFT_STEP = 16;

// −100 bis 100, y nach unten
export class Pen {
  readonly layers = {} as Record<Layer, CanvasRenderingContext2D>;
  readonly domes: Dome[] = [];
  readonly ripples: Ripple[] = [];
  readonly unit: number;

  constructor(readonly size: number, extent: number, readonly metal: Metal, readonly small: boolean, fit: Fit) {
    this.unit = size / 2 / extent / 100 * fit.zoom;
    for (const layer of LAYERS) {
      const pen = Object.assign(document.createElement("canvas"), { width: size, height: size }).getContext("2d", { willReadFrequently: true })!;
      pen.fillStyle = "black";
      pen.fillRect(0, 0, size, size);
      pen.translate(size / 2, size / 2);
      pen.scale(this.unit, this.unit);
      pen.translate(-fit.x, -fit.y);
      pen.lineJoin = pen.lineCap = "round";
      this.layers[layer] = pen;
    }
  }

  private put(layer: Layer, path: Path2D, color: string | CanvasGradient, line: number, fill: boolean) {
    const pen = this.layers[layer];
    pen.fillStyle = pen.strokeStyle = color;
    pen.lineWidth = line;
    if (fill) pen.fill(path);
    if (line > 0) pen.stroke(path);
  }

  steel(d: string, { line = 0, lift = 0 }: Look = {}, fill = !line) {
    const path = new Path2D(d);
    this.put("solid", path, "white", line, fill);
    this.put("glaze", path, "black", line, fill);
    this.put("lift", path, `rgb(${lift * LIFT_STEP},0,0)`, line, fill);
  }

  glass(d: string, color: Glaze, { rim = 3, line = 0, lift = 0 }: Look = {}) {
    const wall = this.small ? rim * 1.7 : rim;
    if (wall) this.steel(d, { line: line + wall * 2, lift }, !line);
    const path = new Path2D(d);
    const fill = !line;
    this.put("glaze", path, "white", line, fill);
    this.put("paint", path, this.dye(color), line + 3, fill);
    this.put("lift", path, `rgb(${lift * LIFT_STEP},0,0)`, line, fill);
  }

  // nur farbe, kein steg
  tint(d: string, color: Glaze, line = 0) {
    this.put("paint", new Path2D(d), this.dye(color), line, !line);
  }

  cut(d: string) { this.put("solid", new Path2D(d), "black", 0, true); }

  gem(x: number, y: number, r: number, color: string) {
    const size = this.small ? r * 1.25 : r;
    this.glass(circle(x, y, size), color, { rim: 2.4, lift: 3 });
    this.domes.push({ x, y, r: size, cut: true });
  }

  bead(x: number, y: number, r: number) {
    this.steel(circle(x, y, r));
    this.domes.push({ x, y, r, cut: false });
  }

  within(d: string, draw: () => void) {
    const area = new Path2D(d);
    for (const layer of LAYERS) { this.layers[layer].save(); this.layers[layer].clip(area); }
    draw();
    for (const layer of LAYERS) this.layers[layer].restore();
  }

  private dye(color: Glaze) {
    if (typeof color === "string") return color;
    const made = this.layers.paint.createLinearGradient(0, -80, 0, 80);
    made.addColorStop(0, color[0]);
    made.addColorStop(1, color[1]);
    return made;
  }

  read(layer: Layer) { return this.layers[layer].getImageData(0, 0, this.size, this.size).data; }
}

export const LIFT_SCALE = 1 / LIFT_STEP;

export const circle = (x: number, y: number, r: number) => `M${x - r},${y}a${r},${r} 0 1 1 ${r * 2},0a${r},${r} 0 1 1 ${-r * 2},0Z`;
export const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r},${y}h${w - r * 2}a${r},${r} 0 0 1 ${r},${r}v${h - r * 2}a${r},${r} 0 0 1 ${-r},${r}h${r * 2 - w}a${r},${r} 0 0 1 ${-r},${-r}v${r * 2 - h}a${r},${r} 0 0 1 ${r},${-r}Z`;
export const polar = (x: number, y: number, r: number, degrees: number) => {
  const angle = degrees * Math.PI / 180;
  return [x + Math.cos(angle) * r, y + Math.sin(angle) * r] as const;
};
export const heart = (x: number, y: number, s: number) =>
  `M${x},${y + s * .92}C${x - s * .5},${y + s * .5} ${x - s * 1.06},${y + s * .12} ${x - s * 1.06},${y - s * .36}C${x - s * 1.06},${y - s * .98} ${x - s * .26},${y - s * 1.08} ${x},${y - s * .46}C${x + s * .26},${y - s * 1.08} ${x + s * 1.06},${y - s * .98} ${x + s * 1.06},${y - s * .36}C${x + s * 1.06},${y + s * .12} ${x + s * .5},${y + s * .5} ${x},${y + s * .92}Z`;
