import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { ACHIEVEMENTS, ACHIEVEMENT_INFO } from "../../friends/achievements/achievements";
import { ATLAS_COLUMNS } from "./coinScene";

const CELL = 128;
let atlas: HTMLCanvasElement | null = null;
let started = false;

async function build() {
  const holder = document.createElement("div");
  const root = createRoot(holder);
  flushSync(() => root.render(ACHIEVEMENTS.map((id) => {
    const Icon = ACHIEVEMENT_INFO[id].icon;
    return <Icon key={id} xmlns="http://www.w3.org/2000/svg" width={CELL} height={CELL} color="white" strokeWidth={2.4} />;
  })));
  const pictures = await Promise.all([...holder.children].map(async (svg) => {
    const picture = new Image();
    picture.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    await picture.decode();
    return picture;
  }));
  root.unmount();
  const canvas = Object.assign(document.createElement("canvas"), { width: CELL * ATLAS_COLUMNS, height: CELL * ATLAS_COLUMNS });
  const out = canvas.getContext("2d")!;
  // scharf in rot, weich in grün
  const layer = (color: string, blur: number) => {
    const one = Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height });
    const pen = one.getContext("2d")!;
    pen.filter = blur ? `blur(${blur}px)` : "none";
    pictures.forEach((picture, index) => pen.drawImage(picture, (index % ATLAS_COLUMNS) * CELL, Math.floor(index / ATLAS_COLUMNS) * CELL));
    pen.filter = "none";
    pen.globalCompositeOperation = "source-in";
    pen.fillStyle = color;
    pen.fillRect(0, 0, one.width, one.height);
    return one;
  };
  out.fillStyle = "black";
  out.fillRect(0, 0, canvas.width, canvas.height);
  out.globalCompositeOperation = "lighter";
  out.drawImage(layer("#f00", 0), 0, 0);
  out.drawImage(layer("#0f0", 2.6), 0, 0);
  atlas = canvas;
}

export function coinAtlas(): HTMLCanvasElement | null {
  if (!started) {
    started = true;
    build().catch(() => { started = false; });
  }
  return atlas;
}
