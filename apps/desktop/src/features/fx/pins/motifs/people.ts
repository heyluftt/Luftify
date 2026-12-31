import { circle, heart, polar, type Pen } from "../pen";
import { frame } from "../frame";

const RINGS = ["#17c3c9", "#ff7a59", "#ffd23f", "#7d6bff"] as const;
const LAYOUT = [
  { r: 40, at: [[-24, 0], [24, 0]] },
  { r: 37, at: [polar(0, 7, 34, -90), polar(0, 7, 34, 30), polar(0, 7, 34, 150)] },
  { r: 34, at: [[-27, -27], [27, -27], [27, 27], [-27, 27]] },
] as const;

export function friends(pen: Pen, stage: number) {
  const { r, at } = LAYOUT[stage - 1]!;
  const wide = pen.small ? 14 : 12;
  const outer = r + wide / 2 + 3;
  const shape = at.map(([x, y]) => circle(x, y, outer)).join("");
  frame(pen, shape, stage === 3 ? "#0a4650" : "#7fe9e4");
  pen.steel(shape);
  for (const [x, y] of at) pen.cut(circle(x, y, r));
  const ring = (index: number) => pen.glass(circle(at[index]![0], at[index]![1], r), RINGS[index]!, { line: wide, rim: 4.4 });
  at.forEach((_, index) => ring(index));
  at.forEach(([x, y], index) => {
    const next = at[(index + 1) % at.length]!;
    if (at.length === 2 && index) return;
    // außen liegt der frühere ring oben, innen der spätere
    const mx = (x + next[0]) / 2, my = (y + next[1]) / 2, gap = Math.hypot(next[0] - x, next[1] - y), off = Math.hypot(mx, my - (at.length === 3 ? 7 : 0));
    const high = Math.sqrt(r * r - gap * gap / 4);
    const [nx, ny] = off > 1 ? [mx / off, (my - (at.length === 3 ? 7 : 0)) / off] : [0, -1];
    const top = Math.min(index, (index + 1) % at.length);
    pen.within(circle(mx + nx * high, my + ny * high, 20), () => ring(top));
  });
  if (stage === 3) {
    pen.glass(circle(0, 0, 18), "#0a4650", { rim: 3.6, lift: 3 });
    pen.gem(0, 0, 12, "#ffffff");
  }
}

const bubble = (x: number, y: number, w: number, h: number, r: number, tail: number) =>
  `M${x + r},${y}h${w - r * 2}a${r},${r} 0 0 1 ${r},${r}v${h - r * 2}a${r},${r} 0 0 1 ${-r},${r}${tail > 0
    ? `l14,26l-46,-26H${x + r}` : `H${x + r + 40}l-44,30l10,-30h-6`}a${r},${r} 0 0 1 ${-r},${-r}v${r * 2 - h}a${r},${r} 0 0 1 ${r},${-r}Z`;

export function words(pen: Pen, stage: number) {
  const back = stage > 1;
  const front = back ? bubble(-82, -40, 128, 96, 30, -1) : bubble(-80, -66, 160, 118, 36, -1);
  const answer = bubble(-26, -76, 108, 88, 28, 1);
  const shape = back ? answer + front : front;
  frame(pen, shape, stage === 3 ? "#7a0f3a" : "#ffc2d6");
  pen.steel(shape);
  if (back) {
    pen.glass(answer, stage === 3 ? ["#fff1dc", "#f3cfa4"] : ["#8fdcff", "#3f9be8"], { rim: 0 });
    pen.steel(front, { line: 9, lift: 2 }, true);
    if (!pen.small) for (const x of [16, 36, 56]) pen.glass(circle(x, -57, 5), stage === 3 ? "#d2215f" : "#ffffff", { rim: 2 });
  }
  pen.glass(front, ["#ff6ea2", "#d2175c"], { rim: 0, lift: back ? 2 : 0 });
  const [x, y, s] = back ? [-18, 8, 31] : [0, -6, 39];
  pen.glass(heart(x, y, s), ["#ffffff", "#ffe3ea"], { rim: 4, lift: 4 });
  if (stage === 3) {
    pen.glass(heart(x, y, s * .52), "#ff2f6d", { rim: 2.6, lift: 5 });
    if (!pen.small) for (const side of [-1, 1]) pen.gem(x + side * 46, y, 4.6, "#ffffff");
  }
}
