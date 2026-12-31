import type { FxScene } from "../engine";
import { FRAME, RING_KIT } from "./ringBase";
import { bezel } from "./ringSims";

export const RING: FxScene = { ...FRAME, sim: bezel, paint: `${RING_KIT}
const float SIDE = TAU / 12., FLAT = 1.268, INNER = 1.072;
vec4 cut(vec2 p, vec3 pure, vec3 lamp){
  float r = length(p), turned = uData[0].x, id = floor((atan(p.y, p.x) - turned) / SIDE + .5), way = id * SIDE + turned;
  vec2 l = rot(way) * p, out_ = vec2(cos(way), sin(way)), along = vec2(-out_.y, out_.x);
  float v = (l.x - INNER) / (FLAT - .035 - INNER), h = l.y / (l.x * tan(SIDE * .5)), side = h < 0. ? -1. : 1., low = step(v, .5), kite = abs(h) - (1. - abs(v * 2. - 1.));
  vec2 lean = kite < 0. ? vec2(mix(.20, -.24, low), side * .17) : vec2(mix(.50, -.56, low), side * mix(-.30, .34, low));
  if (l.x > FLAT - .035) lean = vec2(1.05, 0.);
  float rim = (r - 1.034) / .040; bool inside = rim < 1.;
  vec3 n = inside ? vec3(p / r * rim, sqrt(max(.02, 1. - rim * rim))) : normalize(vec3(out_ * lean.x + along * lean.y, 1.));
  vec3 q = spin(glance(n), .22 * sin(uT * .5)), deep = pure * pure * .20, sheen = mix(pure, vec3(1), .66); float s = studio(q);
  float mate = inside ? .5 : h1(mod(id, 12.) + (kite < 0. ? 0. : 20.) + side * 3. + low * 7.);
  float hit = pow(sat(dot(q, lamp)), 14.), run = uData[0].w * exp(-pow(apart(way, uData[0].z) * 2.2, 2.));
  vec3 c = mix(deep, pure, sat(s * .9 + .22 * mate - .08)) * (.34 + s * .74 + .28 * mate) + sheen * (hit * .95 + pow(sat(s - 1.1), 1.5) * .5);
  c += kin(pure, .9) * .36 * sat(-q.y) * (1. - s * .5) + sheen * run * (.25 + 1.5 * mate) * (inside ? .5 : 1.);
  return vec4(c, inside ? 0. : hit + run * .6);
}
vec4 paint(vec2 p){
  float r = length(p); if (r < .84 || r > 1.55) return vec4(0);
  vec3 pure = rich(uAcc), c = vec3(0); vec3 lamp = normalize(vec3(mix(vec2(cos(uT * .45), sin(uT * .45)) * .8, uData[1].xy, uData[1].z), .75));
  float a = atan(p.y, p.x) - uData[0].x, l = r * cos(mod(a + SIDE * .5, SIDE) - SIDE * .5), body = edge(l - FLAT) * edge(1. - r);
  if (body > 0.) {
    float o = .25 / uPx; c = (cut(p + vec2(o, o * 1.6), pure, lamp).rgb + cut(p + vec2(-o * 1.6, o), pure, lamp).rgb + cut(p + vec2(-o, -o * 1.6), pure, lamp).rgb + cut(p + vec2(o * 1.6, -o), pure, lamp).rgb) * .25;
    float v = (l - INNER) / (FLAT - .035 - INNER), h = abs(tan(mod(a + SIDE * .5, SIDE) - SIDE * .5) / tan(SIDE * .5));
    float seam = min(min(abs(h - 1. + abs(v * 2. - 1.)) * .055, abs(l - FLAT + .035)), (1. - h) * .16);
    c += mix(pure, vec3(1), .7) * smoothstep(1.4 / uPx, .2 / uPx, seam) * step(INNER, r) * .22;
    c *= 1. - .6 * exp(-abs(r - INNER - .002) * 90.);
  }
  float at = uData[0].z; vec2 tip = vec2(cos(at), sin(at)) * 1.18;
  vec4 flare = light(mix(pure, vec3(1), .7) * star(p - tip, .34) * uData[0].w * .9) * smoothstep(1.55, 1.4, r);
  return over(flare, over(solid(film(c * 1.12), body), shed(r, 1., FLAT + .01, .6)));
}` };
