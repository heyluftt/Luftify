import { SHARDS, shardStart } from "./elementSimGlass";

type Point = [number, number];
const odd = (index: number, salt: number) => { const raw = Math.sin(index * 127.1 + salt * 31.7) * 43758.5453; return raw - Math.floor(raw); };
const polar = (angle: number, radius: number): Point => [Math.cos(angle) * radius, Math.sin(angle) * radius];
const number = (value: number) => value.toFixed(4);

// kanten der scherben als normale und abstand, dazu mitte und spitze
export function shardTables(): string {
  const edges: string[] = [], middles: string[] = [], tips: string[] = [];
  for (let index = 0; index < SHARDS; index++) {
    const after = (index + 1) % SHARDS, right = shardStart(index), left = shardStart(index + 1), wide = left - right;
    const swirl = .10 + odd(index, 1) * .16, swirlNext = .10 + odd(after, 1) * .16;
    const long = wide > .5 ? 1.36 + odd(index, 4) * .16 : 1.24 + odd(index, 4) * .22;
    const peak = right + swirl + wide * (index % 2 ? .78 : .42 + odd(index, 2) * .3);
    const points = [polar(right, 1), polar(right + swirl * .55, 1.10 + odd(index, 5) * .07), polar(peak, long), polar(left + swirlNext * .55, 1.09 + odd(index, 6) * .05), polar(left, 1)];
    for (let edge = 0; edge < 4; edge++) {
      const [ax, ay] = points[edge]!, [bx, by] = points[edge + 1]!, length = Math.hypot(bx - ax, by - ay);
      const nx = (by - ay) / length, ny = (ax - bx) / length;
      edges.push(`vec3(${number(nx)},${number(ny)},${number(ax * nx + ay * ny)})`);
    }
    const angle = (right + left) / 2 + .07, middle = polar(angle, 1.18), foot = polar(right + wide * (.35 + odd(index, 8) * .3), 1), tip = polar(peak, long);
    middles.push(`vec3(${number(middle[0])},${number(middle[1])},${number(angle)})`);
    tips.push(`vec4(${[...tip, tip[0] - foot[0], tip[1] - foot[1]].map(number).join(",")})`);
  }
  return `const vec3 EDGE[${SHARDS * 4}] = vec3[](${edges.join(",")});\nconst vec3 MIDDLE[${SHARDS}] = vec3[](${middles.join(",")});\nconst vec4 RIDGE[${SHARDS}] = vec4[](${tips.join(",")});`;
}
