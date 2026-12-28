import { DEFAULT_COVER_PALETTE, extractCoverPalette, type CoverPalette } from "../theme/coverPalette";

export interface RecapLook {
  palette: CoverPalette;
  // winzig und weich, wird nur noch gestreckt
  wash?: string;
}

export const DEFAULT_LOOK: RecapLook = { palette: DEFAULT_COVER_PALETTE };

const WASH_PX = 40;
const KEPT = 40;
const looks = new Map<string, RecapLook>();

export const knownLook = (coverUri: string | null | undefined) => coverUri ? looks.get(coverUri) : undefined;

export async function loadLook(coverUri: string, coverData: string): Promise<RecapLook> {
  const known = looks.get(coverUri);
  if (known) return known;
  const [palette, wash] = await Promise.all([extractCoverPalette(coverData), drawWash(coverData).catch(() => undefined)]);
  const look: RecapLook = { palette, ...(wash ? { wash } : {}) };
  looks.set(coverUri, look);
  if (looks.size > KEPT) looks.delete(looks.keys().next().value!);
  return look;
}

async function drawWash(source: string): Promise<string | undefined> {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = WASH_PX;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  context.filter = "blur(5px) saturate(1.35)";
  // überstehend, sonst werden die ränder durchsichtig
  context.drawImage(image, -12, -12, WASH_PX + 24, WASH_PX + 24);
  return canvas.toDataURL("image/png");
}
