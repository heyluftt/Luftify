import { fieldFrom } from "./nameField";

// in geviert, stehen so auch im shader
const DEEP = .12;
const REACH = .6;
const SHARPNESS = 88;

export const nameMargin = (fontSize: number, room: number) => Math.round(fontSize * room);

export interface NamePicture {
  image: ImageData;
  // in geviert, grundlinie unter der mitte
  base: number;
  cap: number;
  /** Letters that fit before the dots. */
  fits: number;
}

const EMOJI = /\p{Emoji_Presentation}|\uFE0F|\u20E3/u;
const letters = new Intl.Segmenter(undefined, { granularity: "grapheme" });
// emoji behalten ihre farben
export function nameParts(text: string): { text: string; emoji: boolean }[] {
  if (!EMOJI.test(text)) return [{ text, emoji: false }];
  const parts: { text: string; emoji: boolean }[] = [];
  for (const { segment } of letters.segment(text)) {
    const emoji = EMOJI.test(segment);
    const last = parts.at(-1);
    if (last && last.emoji === emoji) last.text += segment;
    else parts.push({ text: segment, emoji });
  }
  return parts;
}

let pen: CanvasRenderingContext2D | null = null;
let last: { key: string; picture: NamePicture }[] = [];

function fitted(out: CanvasRenderingContext2D, text: string, width: number) {
  if (out.measureText(text).width <= width + 1) return text;
  let end = text.length;
  while (end > 1 && out.measureText(`${text.slice(0, end)}…`).width > width) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}

// jeder buchstabe bekommt im alpha seine eigene zahl
function number(image: ImageData, out: CanvasRenderingContext2D, text: string, left: number, scale: number) {
  const { data, width, height } = image;
  let from = 0, index = 0, before = "";
  for (const { segment } of letters.segment(text)) {
    before += segment;
    const end = before.length === text.length ? width : Math.min(width, Math.round((left + out.measureText(before).width) * scale));
    const own = Math.round(((index++ * .618 + .37) % 1) * 255);
    for (let y = 0; y < height; y++) for (let x = from; x < end; x++) data[(y * width + x) * 4 + 3] = own;
    from = Math.max(from, end);
  }
}

export function nameTexture(element: HTMLElement, text: string, room: number, fresh = false): NamePicture | null {
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const css = getComputedStyle(element);
  const size = Number.parseFloat(css.fontSize);
  if (!width || !height || !size) return null;
  const margin = nameMargin(size, room);
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.max(dpr, Math.min(Math.max(3, dpr * 2), SHARPNESS / size));
  const font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  const key = [text, width, height, scale, room, font, css.letterSpacing].join("|");
  const known = last.find((entry) => entry.key === key);
  if (known && !fresh) return known.picture;
  pen ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const out = pen;
  if (!out) return null;
  out.canvas.width = Math.round((width + margin * 2) * scale);
  out.canvas.height = Math.round((height + margin * 2) * scale);
  out.scale(scale, scale);
  out.font = font;
  out.fillStyle = "#fff";
  out.letterSpacing = css.letterSpacing === "normal" ? "0px" : css.letterSpacing;
  const shown = fitted(out, text, width);
  const box = out.measureText("H");
  const up = box.fontBoundingBoxAscent;
  const down = box.fontBoundingBoxDescent;
  const baseline = margin + (height - up - down) / 2 + up;
  let before = "";
  for (const part of nameParts(shown)) {
    if (!part.emoji) out.fillText(part.text, margin + (before ? out.measureText(before).width : 0), baseline);
    before += part.text;
  }
  const image = out.getImageData(0, 0, out.canvas.width, out.canvas.height);
  fieldFrom(image, DEEP * size * scale, REACH * size * scale);
  number(image, out, shown, margin, scale);
  const picture = { image, base: (up - down) / 2 / size, cap: box.actualBoundingBoxAscent / size, fits: shown === text ? text.length : shown.length - 1 };
  last = [{ key, picture }, ...last.filter((entry) => entry.key !== key)].slice(0, 12);
  return picture;
}
