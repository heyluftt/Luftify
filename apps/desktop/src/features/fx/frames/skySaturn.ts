import type { FxScene } from "../engine";
import { FRAME } from "./ringFrames";
import { SKY } from "./skyGlsl";
import { saturn } from "./skySims";

export const ORBIT: FxScene = { ...FRAME, sim: saturn, paint: `${SKY}
// farbton halten, sonst wird orange zitronengelb
vec3 tone(vec3 c){ c = max(c, 0.); float m = max(c.r, max(c.g, max(c.b, .001))); return mix(glow(c), c / m * glow(vec3(m)).x, .75); }
const vec3 SUN = vec3(-.555, .625, .549);
float cut(float at, float x, float f){ return smoothstep(at - f, at + f, x); }
float veil(float e, float f){
  float c = cut(1.10, e, f) * .42, b = cut(1.175, e, f), gap = cut(1.352, e, f), a = cut(1.392, e, f);
  float d = mix(mix(c, .97, b), .05, gap); d = mix(d, .86, a);
  d *= 1. - .85 * (1. - cut(.007, abs(e - 1.482), f)) * step(f, .02);
  return d * (1. - cut(1.522, e, f)) + .62 * (1. - cut(.007, abs(e - 1.556), max(f, .006))); }
vec4 moon(vec2 q, vec4 m, vec3 tint){ vec2 v = (q - m.xy) / m.w; float d = dot(v, v); if (d > 1.4) return vec4(0); vec3 n = vec3(v, sqrt(max(0., 1. - d)));
  float l = sat(dot(n, SUN) * 1.15), b = noise(vec2(n.y * 5. + noise(n.xy * 4.) * 1.6, n.x * 1.3 + m.w * 90.));
  vec3 c = tint * (.07 + 1.35 * l) * (.55 + .8 * b) + mix(tint, vec3(1), .6) * (pow(1. - n.z, 2.5) * l * .9 + .6 * pow(sat(dot(n, normalize(SUN + vec3(0, 0, 1)))), 24.));
  return solid(film(c), 1. - smoothstep(1. - 1.8 / (uPx * m.w), 1. + .4 / (uPx * m.w), sqrt(d))); }
vec4 paint(vec2 p){
  float r = length(p), sq = uData[0].y, c = sqrt(1. - sq * sq); vec2 q = rot(uData[0].x) * p; vec4 m = uData[1], k = uData[2];
  vec2 s = vec2(q.x, q.y / sq); float er = length(s), az = atan(s.y, s.x);
  vec4 under = vec4(0), ring = vec4(0);
  if (r < 1.012) {
    vec3 ball = vec3(q, sqrt(max(0., 1. - r * r))), up = vec3(0, c, sq); float h = -dot(ball, up) / dot(SUN, up), dark_ = 0.;
    if (h > 0.) { vec3 at = ball + SUN * h; dark_ = veil(length(vec2(at.x, dot(at, vec3(0, sq, -c)))), .012 + h * .012) * .74; }
    dark_ = max(dark_, .85 * smoothstep(m.w * 1.25, m.w * .7, length(cross(ball - m.xyz, SUN))) * step(0., dot(m.xyz - ball, SUN)));
    float lit = dot(ball, SUN); dark_ = 1. - (1. - dark_) * (1. - .48 * smoothstep(.25, -.5, lit));
    under = solid(uAcc * .03, dark_ * (1. - smoothstep(.985, 1.008, r)));
  }
  float day = sat(dot(q / max(r, .01), normalize(SUN.xy)) * .6 + .55), air = r > 1. ? exp(-(r - 1.) * 38.) : exp(-(1. - r) * 34.);
  under = over(light(mix(uAcc, vec3(1), .3) * air * day * day * .8), under);
  if (er > 1.07 && er < 1.6 && (q.y < 0. || r > .98)) {
    float foot = length(vec2(q.x, q.y / (sq * sq))) / er / uPx, f = max(foot * .75, .0035);
    float lag = mod(uData[3].x - az, TAU), e = er + sin(lag * 17.) * exp(-lag * 1.5) * .006;
    float a = veil(e, f);
    float fine = (n1(e * 34.) - .5) * .9 + (n1(e * 88. + 7.) - .5) * .95 * smoothstep(.9, .3, foot * 88.) + (n1(e * 210.) - .5) * .8 * smoothstep(.9, .3, foot * 210.);
    float band = floor(e * 24.), turn_ = az + uData[0].z * (2.4 / (e * e)) + band * 1.7;
    float clump = pn(vec2(turn_ / TAU * 9., band * 3.7), 9.), grit = pow(pn(vec2(turn_ / TAU * 150., e * 95.), 150.), 7.) * smoothstep(35., 70., uPx);
    vec3 cream = mix(vec3(1., .95, .88), uAcc, .58), kin_ = kin(uAcc, .8), deep_ = mix(uAcc, uAcc * uAcc, .3) * 1.12;
    vec3 t = mix(kin_ * kin_ * .7, deep_, smoothstep(1.13, 1.20, e)); t = mix(t, cream, smoothstep(1.23, 1.28, e) * smoothstep(1.34, 1.29, e) * .72);
    t = mix(t, mix(kin_, cream, .12), smoothstep(1.37, 1.40, e)); t = mix(t, deep_, smoothstep(1.44, 1.52, e) * .7);
    t *= (.88 + fine * .85) * (.78 + .45 * clump);
    t = max(mix(vec3(lum(t)), t, 1.28), 0.); vec3 at = vec3(q, -s.y * c); float along = dot(at, SUN), night = along < 0. ? 1. - smoothstep(.95, 1.05, sqrt(max(0., dot(at, at) - along * along))) : 0.;
    night = max(night, smoothstep(m.w * 1.2, m.w * .75, length(cross(at - m.xyz, SUN))) * step(0., dot(m.xyz - at, SUN)));
    float g = cos(az - uData[0].w), sheen = pow(sat(g), 26.) + .55 * pow(sat(-g), 34.), wave = uData[3].w * exp(-pow(arc(az - uData[3].z) * 2.6, 2.));
    vec3 lit = t * (.88 + .26 * cos(az - 3.7)) * 1.75 + mix(cream, vec3(1), .5) * ((sheen * .75 + wave * .9) * (.45 + clump * .5 + fine * .5) + grit * .6);
    ring = solid(tone(lit * (1. - night * .93)) * (uDark < .5 ? .80 : 1.), a * (.86 + .14 * clump) * (q.y < 0. ? 1. : smoothstep(.992, 1.006, r)));
  }
  float deep = -s.y * c;
  vec4 a = moon(q, m, mix(kin(uAcc, 1.1), vec3(1., .86, .72), .35)), b = moon(q, k, vec3(.93, .92, .96));
  if (m.z < 0.) a *= smoothstep(.992, 1.006, r); if (k.z < 0.) b *= smoothstep(.992, 1.006, r);
  vec4 o_ = deep > m.z ? over(ring, a) : over(a, ring); o_ = deep > k.z ? o_ + b * (1. - o_.a) : over(b, o_);
  return over(o_, under);
}` };
