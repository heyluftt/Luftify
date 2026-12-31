import { pinLook } from "../../friends/achievements/families";
import type { AchievementId } from "../../friends/achievements/achievements";
import { onRatio } from "../ratio";
import { fitOf, pinMaps, sheetOf, type PinMaps } from "./pinMaps";
import { TRAY_COLUMNS } from "./pinTray";
import { shadeMould, shadePin } from "./shade";

export const SHEET = 256;
export const HERO_SHEET = 320;

interface Job { key: string; make: () => void }

const pictures = new Map<string, string>();
const sheets = new Map<string, ImageData>(), trays = new Map<string, ImageData>();
const waiting: Job[] = [];
const broken = new Set<string>();
const listeners = new Set<() => void>();
let running = false;

function recent<T>(from: Map<string, T>, key: string) {
  const known = from.get(key);
  if (known) { from.delete(key); from.set(key, known); }
  return known;
}
function keep<T>(into: Map<string, T>, key: string, value: T, most: number) {
  into.set(key, value);
  for (const old of into.keys()) { if (into.size <= most) break; into.delete(old); }
}

// stück für stück, sonst ruckelt die seite
function work() {
  const start = performance.now();
  while (waiting.length && performance.now() - start < 6) {
    const { key, make } = waiting.shift()!;
    try { make(); } catch { broken.add(key); }
  }
  listeners.forEach((tell) => tell());
  running = waiting.length > 0;
  if (running) window.setTimeout(work, 8);
}

function queue(key: string, make: () => void) {
  if (broken.has(key) || waiting.some((job) => job.key === key)) return;
  waiting.push({ key, make });
  if (!running) { running = true; window.setTimeout(work); }
}

const ready = new Set<string>();
function draw(key: string, id: AchievementId, small: boolean, make: () => void) {
  const fit = `fit ${id} ${small}`;
  if (!ready.has(fit)) queue(fit, () => { fitOf(id, small); ready.add(fit); });
  queue(key, make);
}

onRatio(() => listeners.forEach((tell) => tell()));

export const onPinArt = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };

const isNight = () => getComputedStyle(document.documentElement).colorScheme !== "light";
let night = isNight();
new MutationObserver(() => {
  if (isNight() === night) return;
  night = !night;
  listeners.forEach((tell) => tell());
}).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style", "class"] });

export function pinPicture(id: AchievementId, pixels: number, locked: boolean): string | undefined {
  const look = locked ? night : null;
  const key = `${id} ${pixels} ${look}`;
  const known = pictures.get(key);
  if (known) return known;
  const small = pixels < 50;
  draw(key, id, small, () => {
    const every = pixels > 120 ? 2 : pixels > 60 ? 3 : 5;
    const maps = pinMaps(id, pixels * every, { small, extent: small ? 1 : 1.12 });
    const canvas = Object.assign(document.createElement("canvas"), { width: pixels, height: pixels });
    canvas.getContext("2d")!.putImageData(look !== null ? shadeMould(maps, pixels, look) : shadePin(maps, pinLook(id).metal, pixels, small), 0, 0);
    pictures.set(key, canvas.toDataURL());
  });
  return undefined;
}

export function pinSheet(id: AchievementId, size: number): ImageData | null {
  const key = `${id} ${size}`;
  const known = recent(sheets, key);
  if (known) return known;
  draw(key, id, false, () => keep(sheets, key, sheetOf([pinMaps(id, size)]), 36));
  return sheets.get(`${id} ${SHEET}`) ?? null;
}
export const warmHero = (id: AchievementId) => { pinSheet(id, HERO_SHEET); };

const cells = new Map<AchievementId, PinMaps>();
export function traySheet(ids: readonly AchievementId[]): ImageData | null {
  const key = ids.join();
  const known = recent(trays, key);
  if (known) return known;
  for (const id of ids) if (!cells.has(id)) draw(`cell ${id}`, id, false, () => { cells.set(id, pinMaps(id, 176)); });
  if (!ids.every((id) => cells.has(id))) return null;
  const made = sheetOf(ids.map((id) => cells.get(id)!), TRAY_COLUMNS);
  keep(trays, key, made, 4);
  return made;
}
