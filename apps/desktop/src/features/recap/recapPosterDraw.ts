import { t } from "../../i18n";
import { joinCreatorNames } from "../analytics/analyticsFormatting";
import { recapAmount, recapCount, recapPersona } from "./recapFormat";
import type { RecapLook } from "./recapLook";
import type { RecapFacts } from "./recapPlan";
import { recapRing, type RingMark } from "./recapRing";
import type { ListeningRecap, RecapPeriod } from "./recapTypes";

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1620;

const PAD = 72;
const INNER = POSTER_WIDTH - PAD * 2;
const RING = { x: POSTER_WIDTH / 2, y: 536, cover: 206, label: 236, from: 264, to: 452 };
const ARTISTS_X = 672;

export interface PosterInput {
  recap: ListeningRecap;
  period: RecapPeriod;
  facts: RecapFacts;
  look: RecapLook;
  coverData?: string | undefined;
}

export type PaintPoster = (context: CanvasRenderingContext2D, progress: number) => void;

let last: { input: PosterInput; paint: Promise<PaintPoster> } | undefined;

export function preparePoster(input: PosterInput): Promise<PaintPoster> {
  const known = last?.input;
  if (last && known && known.recap === input.recap && known.look === input.look && known.coverData === input.coverData) return last.paint;
  last = { input, paint: compose(input) };
  return last.paint;
}

let family = "system-ui, sans-serif";

const breathe = () => new Promise((resolve) => window.setTimeout(resolve, 16));

async function compose(input: PosterInput): Promise<PaintPoster> {
  const [cover, wash] = await Promise.all([loadImage(input.coverData), loadImage(input.look.wash)]);
  family = getComputedStyle(document.documentElement).getPropertyValue("--font-display") || family;
  const still = newCanvas(POSTER_WIDTH, POSTER_HEIGHT);
  const pen = still.getContext("2d")!;
  drawBackground(pen, input.look, wash);
  if (cover) drawCover(pen, cover);
  await breathe();
  drawWords(pen, input);
  await breathe();
  const colourAt = rimColours(wash);
  const marks = placeMarks(recapRing(input.recap, input.period)).map((mark) => ({ ...mark, colour: colourAt(mark.angle) }));
  drawLabels(pen, marks);
  return (context, progress) => {
    context.drawImage(still, 0, 0);
    drawRing(context, marks, progress);
  };
}

function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function loadImage(source: string | undefined): Promise<HTMLImageElement | undefined> {
  if (!source?.startsWith("data:image/")) return undefined;
  const image = new Image();
  image.src = source;
  return image.decode().then(() => image, () => undefined);
}

function drawBackground(pen: CanvasRenderingContext2D, look: RecapLook, wash: HTMLImageElement | undefined) {
  pen.fillStyle = look.palette.shadow;
  pen.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
  pen.imageSmoothingQuality = "high";
  if (wash) {
    // in zwei schritten, sonst sieht man das raster
    const soft = newCanvas(270, 405);
    const middle = soft.getContext("2d")!;
    middle.imageSmoothingQuality = "high";
    middle.filter = "blur(14px)";
    middle.drawImage(wash, -30, -30, 330, 465);
    pen.drawImage(soft, 0, 0, POSTER_WIDTH, POSTER_HEIGHT);
  }
  const veil = pen.createLinearGradient(0, 0, 0, POSTER_HEIGHT);
  veil.addColorStop(0, "rgba(0,0,0,.16)");
  veil.addColorStop(0.55, "rgba(0,0,0,.4)");
  veil.addColorStop(1, "rgba(0,0,0,.68)");
  pen.fillStyle = veil;
  pen.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
}

function drawCover(pen: CanvasRenderingContext2D, cover: HTMLImageElement) {
  const { x, y, cover: radius } = RING;
  pen.save();
  pen.beginPath();
  pen.arc(x, y, radius, 0, Math.PI * 2);
  pen.clip();
  pen.drawImage(cover, x - radius, y - radius, radius * 2, radius * 2);
  pen.restore();
}

function rimColours(wash: HTMLImageElement | undefined): (angle: number) => string {
  const size = 40;
  const pen = newCanvas(size, size).getContext("2d", { willReadFrequently: true })!;
  if (!wash) return () => "#fff";
  pen.drawImage(wash, 0, 0, size, size);
  const { data } = pen.getImageData(0, 0, size, size);
  return (angle) => {
    const x = Math.round(size / 2 + Math.sin(angle) * 17);
    const y = Math.round(size / 2 - Math.cos(angle) * 17);
    const at = (y * size + x) * 4;
    const rgb = [data[at]!, data[at + 1]!, data[at + 2]!];
    const lift = 255 / Math.max(40, ...rgb);
    return `rgb(${rgb.map((value) => Math.min(255, value * lift) * 0.62 + 97).join(" ")})`;
  };
}

function placeMarks(marks: RingMark[]) {
  const gap = marks.length / 110;
  let gaps = 0;
  const placed = marks.map((mark, index) => {
    if (index && mark.group !== marks[index - 1]!.group) gaps += 1;
    return { ...mark, at: index + gaps * gap };
  });
  const total = marks.length + (gaps + (gaps ? 1 : 0)) * gap;
  return placed.map((mark) => ({ ...mark, angle: mark.at / total * Math.PI * 2, step: Math.PI * 2 / total }));
}

type PlacedMark = ReturnType<typeof placeMarks>[number];
type ColouredMark = PlacedMark & { colour: string };

function drawLabels(pen: CanvasRenderingContext2D, marks: PlacedMark[]) {
  setFont(pen, 21, 600);
  pen.fillStyle = "rgba(255,255,255,.62)";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (const { label, angle } of marks) {
    if (label) pen.fillText(label, RING.x + Math.sin(angle) * RING.label, RING.y - Math.cos(angle) * RING.label);
  }
}

function drawRing(pen: CanvasRenderingContext2D, marks: ColouredMark[], progress: number) {
  if (!marks.length) return;
  pen.save();
  pen.translate(RING.x, RING.y);
  pen.lineCap = "round";
  pen.lineWidth = Math.max(1.6, Math.min(16, marks[0]!.step * RING.from * 0.56));
  marks.forEach(({ level, angle, colour }, index) => {
    const local = Math.max(0, Math.min(1, (progress * 1.5 - index / marks.length) * 2));
    const grown = 1 - (1 - local) ** 3;
    if (grown <= 0) return;
    const reach = RING.from + 4 + (RING.to - RING.from - 4) * level ** 0.85 * grown;
    pen.beginPath();
    pen.moveTo(Math.sin(angle) * RING.from, -Math.cos(angle) * RING.from);
    pen.lineTo(Math.sin(angle) * reach, -Math.cos(angle) * reach);
    pen.globalAlpha = level ? 1 : 0.35;
    pen.strokeStyle = colour;
    pen.stroke();
  });
  pen.restore();
}

function drawWords(pen: CanvasRenderingContext2D, { recap, period, facts }: PosterInput) {
  const { overview } = recap;
  const strong = "#fff";
  const soft = "rgba(255,255,255,.7)";
  pen.textAlign = "left";
  pen.textBaseline = "alphabetic";
  const write = (text: string, x: number, y: number, size: number, weight: number, color: string, width: number) => {
    setFont(pen, size, weight);
    pen.fillStyle = color;
    const line = cut(pen, text, width);
    pen.fillText(line, x, y);
    return pen.measureText(line).width;
  };

  pen.strokeStyle = strong;
  pen.lineWidth = 5;
  pen.beginPath();
  pen.arc(PAD + 11, 81, 9, 0, Math.PI * 2);
  pen.stroke();
  write(t("recap.brand"), PAD + 34, 90, 26, 600, strong, 400);

  let size = 124;
  do setFont(pen, size, 780, -0.035);
  while (pen.measureText(period.title).width > INNER && (size -= 4) > 60);
  pen.fillStyle = strong;
  pen.fillText(cut(pen, period.title, INNER), PAD - size * 0.05, 1086);

  const persona = write(recapPersona(facts), PAD, 1142, 32, 650, strong, 420);
  write(period.dates, PAD + persona + 24, 1142, 32, 400, soft, INNER - persona - 24);

  const amount = recapAmount(overview.totalListeningMs);
  const numbers: [string, string, number][] = [
    [recapCount(amount.value), amount.unit, PAD],
    [recapCount(overview.qualifiedPlayCount), t("recap.page.stat.plays"), PAD + 300],
    [recapCount(facts.activeDays), t("recap.summary.activeDays"), ARTISTS_X],
  ];
  for (const [value, name, x] of numbers) {
    write(value, x, 1244, 60, 740, strong, 280);
    write(name, x, 1282, 26, 400, soft, 320);
  }

  write(t("recap.summary.topSongs"), PAD, 1356, 26, 400, soft, 400);
  write(t("recap.summary.topArtists"), ARTISTS_X, 1356, 26, 400, soft, 336);
  const row = (index: number) => 1402 + index * 38;
  const songs = ARTISTS_X - PAD - 48;
  overview.topTracks.slice(0, 5).forEach(({ track }, index) => {
    const title = write(track.title, PAD, row(index), 28, 650, strong, songs * 0.72);
    const left = songs - title - 14;
    if (left > 70) write(joinCreatorNames(track.creators), PAD + title + 14, row(index), 28, 400, soft, left);
  });
  overview.topArtists.slice(0, 5).forEach(({ creator }, index) => {
    write(creator.name, ARTISTS_X, row(index), 28, 650, strong, POSTER_WIDTH - PAD - ARTISTS_X);
  });
}

function setFont(pen: CanvasRenderingContext2D, size: number, weight: number, tracking = -0.01) {
  pen.font = `${weight} ${size}px ${family}`;
  pen.letterSpacing = `${size * tracking}px`;
}

function cut(pen: CanvasRenderingContext2D, text: string, width: number): string {
  if (pen.measureText(text).width <= width) return text;
  let end = text.length;
  while (end > 1 && pen.measureText(`${text.slice(0, end)}…`).width > width) end -= 1;
  return `${text.slice(0, end).trimEnd()}…`;
}
