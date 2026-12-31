import type { Pen } from "./pen";

const points = (d: string, step: number) => {
  const found: { x: number; y: number; nx: number; ny: number }[] = [];
  for (const piece of d.match(/M[^M]*/g) ?? []) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", piece);
    const length = path.getTotalLength();
    const count = Math.round(length / step);
    for (let index = 0; index < count; index++) {
      const at = path.getPointAtLength(index / count * length);
      const next = path.getPointAtLength(Math.min(length, index / count * length + .5));
      const dx = next.x - at.x, dy = next.y - at.y, size = Math.hypot(dx, dy) || 1;
      found.push({ x: at.x, y: at.y, nx: dy / size, ny: -dx / size });
    }
  }
  return found;
};

type Spot = ReturnType<typeof points>[number];
const known = new Map<string, Spot[]>();

// die leinwand zu fragen dauert, darum gemerkt
function spotsAround(pen: Pen, shape: string, step: number, away: number, clear: number, gap: number): Spot[] {
  const key = `${shape} ${step} ${away}`;
  const found = known.get(key);
  if (found) return found;
  const { solid } = pen.layers;
  const area = new Path2D(shape);
  const kept: Spot[] = [];
  solid.save();
  solid.resetTransform();
  solid.lineWidth = clear * 2;
  for (const at of points(shape, step)) {
    const x = at.x + at.nx * away, y = at.y + at.ny * away;
    if (kept.every((one) => Math.hypot(one.x + one.nx * away - x, one.y + one.ny * away - y) > gap)
      && !solid.isPointInPath(area, x, y) && !solid.isPointInStroke(area, x, y)) kept.push(at);
  }
  solid.restore();
  known.set(key, kept);
  return kept;
}

function studs(pen: Pen, shape: string, away: number, size: number, step: number, gems?: string) {
  spotsAround(pen, shape, step, away, away - 1, step * .86).forEach(({ x, y, nx, ny }, index) => gems && index % 2 === 0
    ? pen.gem(x + nx * away, y + ny * away, size * 1.35, gems) : pen.bead(x + nx * away, y + ny * away, size));
}

// perlmutt in lauter kleinen zellen, wie ein strahlenkranz
const PEARL = ["#f7f0ff", "#a8cfff"] as const;
function halo(pen: Pen, shape: string) {
  pen.steel(shape, { line: 38 }, true);
  pen.glass(shape, PEARL[0], { line: 30, rim: 0 });
  const cells = spotsAround(pen, shape, 8.4, 15, 13.6, 6);
  const near = (index: number, away: number) => {
    const one = cells[index]!, next = cells[(index + away) % cells.length]!;
    return Math.hypot(next.x - one.x, next.y - one.y) < 14 ? next : undefined;
  };
  cells.forEach(({ x, y, nx, ny }, index) => {
    const next = index % 2 ? near(index, 1) : undefined;
    if (next) pen.tint(`M${x},${y}L${x + nx * 17},${y + ny * 17}L${next.x + next.nx * 17},${next.y + next.ny * 17}L${next.x},${next.y}Z`, PEARL[1]);
  });
  if (!pen.small) cells.forEach(({ x, y, nx, ny }, index) => {
    if (near(index, 1) && near(index, cells.length - 1)) pen.steel(`M${x},${y}L${x + nx * 16},${y + ny * 16}`, { line: 1.7 });
  });
  pen.steel(shape, { line: 9 }, true);
}

export function frame(pen: Pen, shape: string, band: string) {
  const { metal, small } = pen;
  if (metal === 5) return halo(pen, shape);
  if (metal === 1 || small) return pen.steel(shape, { line: metal === 1 ? small ? 11 : 12 : 17 }, true);
  const [band0, outer] = metal === 2 ? [7.5, 11.5] : [10.5, 14.5];
  pen.steel(shape, { line: outer * 2 }, true);
  pen.glass(shape, metal === 4 ? "#07080c" : band, { line: band0 * 2, rim: 0 });
  pen.steel(shape, { line: 7.5 }, true);
  if (metal === 3) studs(pen, shape, 7.2, 2.5, 6.6);
  if (metal === 4) studs(pen, shape, 7.2, 2.1, 12, band);
}
