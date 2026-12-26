const MARGIN = .62;

export const nameMargin = (fontSize: number) => Math.round(fontSize * MARGIN);

function fitted(out: CanvasRenderingContext2D, text: string, width: number) {
  if (out.measureText(text).width <= width + 1) return text;
  let end = text.length;
  while (end > 1 && out.measureText(`${text.slice(0, end)}…`).width > width) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}

// rot scharf, grün weich, blau weit
export function nameTexture(element: HTMLElement, text: string): HTMLCanvasElement | null {
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const css = getComputedStyle(element);
  const size = Number.parseFloat(css.fontSize);
  if (!width || !height || !size) return null;
  const margin = nameMargin(size);
  const scale = Math.min(4, (window.devicePixelRatio || 1) * 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((width + margin * 2) * scale);
  canvas.height = Math.round((height + margin * 2) * scale);
  const out = canvas.getContext("2d");
  if (!out) return null;
  out.fillStyle = "black";
  out.fillRect(0, 0, canvas.width, canvas.height);
  out.scale(scale, scale);
  out.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  if (css.letterSpacing !== "normal") out.letterSpacing = css.letterSpacing;
  const shown = fitted(out, text, width);
  const box = out.measureText(shown);
  const up = box.fontBoundingBoxAscent;
  const down = box.fontBoundingBoxDescent;
  const baseline = margin + (height - up - down) / 2 + up;
  out.globalCompositeOperation = "lighter";
  for (const [color, blur, times] of [["#f00", 0, 1], ["#0f0", .055, 1], ["#00f", .20, 2]] as const) {
    out.filter = blur ? `blur(${size * blur * scale}px)` : "none";
    out.fillStyle = color;
    for (let time = 0; time < times; time++) out.fillText(shown, margin, baseline);
  }
  return canvas;
}
