import type { MutableRefObject } from "react";
import type { VisualizerFrameSink } from "../../../lyrics/useAmbientVisualizer";

export type Rgb = [number, number, number];

export interface GlassAmbientState {
  sink: VisualizerFrameSink;
  playing: boolean;
  /** share of the cover size past each edge */
  reach: number;
  /** 0 to 2 */
  strength: number;
  colors: [Rgb, Rgb, Rgb, Rgb];
}

export type GlassAmbientRef = MutableRefObject<GlassAmbientState>;

export const GLASS_LIGHT: [string, string, string, string] = ["#8fc4ff", "#c3b0ff", "#ffb4d2", "#9fe9d8"];

let probe: CanvasRenderingContext2D | null | undefined;
const parsed = new Map<string, Rgb>();

export function toRgb(color: string): Rgb {
  const known = parsed.get(color);
  if (known) return known;
  probe ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  let rgb: Rgb = [200, 220, 255];
  if (probe) {
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = "#000";
    probe.fillStyle = color;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
    rgb = [r ?? 0, g ?? 0, b ?? 0];
  }
  parsed.set(color, rgb);
  return rgb;
}

function toHsl([r, g, b]: Rgb): [number, number, number] {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const light = (max + min) / 2;
  const range = max - min;
  if (range < 0.001) return [0, 0, light];
  const saturation = range / (1 - Math.abs(2 * light - 1));
  const hue = max === r / 255 ? ((g - b) / 255 / range + 6) % 6 : max === g / 255 ? (b - r) / 255 / range + 2 : (r - g) / 255 / range + 4;
  return [hue * 60, saturation, light];
}

function fromHsl(hue: number, saturation: number, light: number): Rgb {
  const reach = saturation * Math.min(light, 1 - light);
  const channel = (shift: number) => {
    const k = (shift + hue / 30) % 12;
    return Math.round(255 * (light - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [channel(0), channel(8), channel(4)];
}

const turned = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** light, not paint: bright, saturated, and far enough apart to read as a spectrum */
export function asSpectrum(pigments: Rgb[]): [Rgb, Rgb, Rgb, Rgb] {
  const hues: number[] = [];
  return [0, 1, 2, 3].map((index) => {
    const [hue, saturation] = toHsl(pigments[index % pigments.length]!);
    let own = hue;
    for (let tries = 0; tries < 12 && hues.some((other) => turned(own, other) < 26); tries++) own = (own + 30) % 360;
    hues.push(own);
    return fromHsl(own, Math.max(0.62, Math.min(0.92, saturation * 1.3)), 0.64);
  }) as [Rgb, Rgb, Rgb, Rgb];
}
