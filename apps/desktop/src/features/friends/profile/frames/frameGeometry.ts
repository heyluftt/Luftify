/** Frame art draws in a 120 × 120 box; the picture covers the circle of radius 53 in its middle. */
export const CENTER = 60;
export const PICTURE_R = 53;

/** A point at `angle` degrees (0 at the top, clockwise) and `radius` from the centre. */
export function polar(angle: number, radius: number): [number, number] {
  const a = (angle - 90) * Math.PI / 180;
  return [CENTER + Math.cos(a) * radius, CENTER + Math.sin(a) * radius];
}

export const fixed = (value: number) => Number(value.toFixed(2));

/** Same scatter on every render, so nothing jumps between frames or friends. */
export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const circle = (radius: number) => `M${CENTER - radius} ${CENTER}a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0Z`;

/** A flat ring, for `fill-rule: evenodd`. */
export const donut = (inner: number, outer: number) => circle(outer) + circle(inner);

export function sector(from: number, to: number, inner: number, outer: number) {
  const [ax, ay] = polar(from, outer);
  const [bx, by] = polar(to, outer);
  const [cx, cy] = polar(to, inner);
  const [dx, dy] = polar(from, inner);
  return `M${fixed(ax)} ${fixed(ay)}A${outer} ${outer} 0 0 1 ${fixed(bx)} ${fixed(by)}L${fixed(cx)} ${fixed(cy)}A${inner} ${inner} 0 0 0 ${fixed(dx)} ${fixed(dy)}Z`;
}

export function wavy(radius: number, swing: number, lobes: number) {
  const steps = lobes * 16;
  return Array.from({ length: steps }, (_, step) => {
    const angle = step * 360 / steps;
    const [x, y] = polar(angle, radius + Math.sin(angle * lobes * Math.PI / 180) * swing);
    return `${step ? "L" : "M"}${fixed(x)} ${fixed(y)}`;
  }).join("") + "Z";
}
