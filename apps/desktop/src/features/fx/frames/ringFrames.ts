import type { FxScene } from "../engine";
import { equalizer, strings } from "./frameSims";

export const EXTENT = 1.6;

export const RING: FxScene = { extent: EXTENT, paint: `
vec4 paint(vec2 p){
  vec3 n; float w = wide(.062, 1.7); vec4 t = tube(p, 1.0 + w, w, n);
  float a = atan(p.y, p.x), brushed = noise(vec2(t.y * uPx * .9, a * 3.)) * .12;
  vec3 r = spin(mirror(n), uT * .35);
  float sweep = pow(abs(cos(a * .5 - uT * .35)), 26.) + .6 * pow(abs(sin(a * .5 - uT * .35)), 40.);
  vec3 base = mix(uAcc, uAcc * uAcc, .35);
  vec3 c = film(base * (studio(r) * .75 + .42 - brushed) + mix(uAcc, vec3(1), .6) * sweep * (.35 + .65 * n.z));
  float hair = smoothstep(1.2 / uPx, .2 / uPx, abs(t.y - 1.0 - w * 2.75)) * .55;
  return over(solid(c, t.z), solid(uAcc, hair * (.35 + sweep)));
}` };

export const HALO: FxScene = { extent: EXTENT, paint: `
vec4 paint(vec2 p){
  float r = length(p); vec2 d = p / max(r, 1e-3);
  float k = noise(vec3(d * 1.15, uT * .28)), k2 = noise(vec3(d * 2.6 + 9., uT * .45));
  vec3 c = mix(turn(uAcc, 1.15), turn(uAcc, -.95), smoothstep(.25, .75, k)); c = mix(c, uAcc, .35 + .3 * k2);
  float e = r - 1.02, w = wide(.014, .9);
  float reach = .10 + .17 * k2 * k2 + .05 * sin(uT * 1.1);
  float glow = exp(-max(e, 0.) / reach) * smoothstep(-.05, .0, e) * smoothstep(1.58, 1.25, r);
  float core = exp(-pow(e / w, 2.));
  float strands = pow(noise(vec3(d * 5.5, r * 2. - uT * .35)), 3.) * exp(-max(e, 0.) / .16) * step(0., e) * smoothstep(1.58, 1.2, r);
  return light(c * (glow * .95 + strands * .9) + mix(c, vec3(1), .75) * core * 1.1);
}` };

export const EQUALIZER: FxScene = { extent: EXTENT, sim: equalizer, paint: `
float slot(int i){ return uData[i / 4][i % 4]; }
vec4 paint(vec2 p){
  float r = length(p), a = atan(p.x, -p.y), n = 40., f = a / TAU * n, i = floor(f + .5), u = (f - i) / n * TAU * r;
  int id = int(mod(i, n));
  float h = slot(id) * .40, top = slot(64 + id) * .40 + .03, w = max(.034, 1.1 / uPx), y = r - 1.075;
  float d = length(vec2(u, y - clamp(y, 0., h))) - w, aa = .8 / uPx;
  float lit = sat(y / .4), round_ = sqrt(max(0., 1. - pow(u / w, 2.)));
  vec3 hue = mix(uAcc, turn(uAcc, -.8), lit * 1.1);
  vec3 c = hue * (.35 + .75 * round_) + pow(round_, 6.) * .22 * smoothstep(-w, h, y);
  vec4 bar = solid(film(c * 1.25), smoothstep(aa, -aa, d));
  float pd = length(vec2(max(abs(u) - w * .45, 0.), y - top - w)) - w * .36;
  vec4 peak = solid(mix(hue, vec3(1), .65), smoothstep(aa, -aa, pd) * smoothstep(.0, .05, top - h + .03));
  vec3 nn; float rw = wide(.022, .9); vec4 t = tube(p, 1.0 + rw, rw, nn);
  vec4 glow = light(hue * exp(-max(d, 0.) * 26.) * .28 * step(1., r));
  return over(over(bar, peak), over(solid(metal(nn, uAcc, 0.), t.z), glow));
}` };

export const STRINGS: FxScene = { extent: EXTENT, sim: strings, paint: `
float slot(int i){ return uData[i / 4][i % 4]; }
float wave(int s, float a){ float f = fract(a / TAU + 1.) * 40.; int i = int(floor(f)); f = fract(f);
  float A = slot(s * 40 + (i + 39) % 40), B = slot(s * 40 + i), C = slot(s * 40 + (i + 1) % 40), D = slot(s * 40 + (i + 2) % 40);
  return B + .5 * f * (C - A + f * (2. * A - 5. * B + 4. * C - D + f * (3. * (B - C) + D - A))); }
vec4 paint(vec2 p){
  float r = length(p), a = atan(p.y, p.x); vec4 c = vec4(0);
  for (int s = 0; s < 3; s++) {
    float k = float(s), v = wave(s, a), R = 1.07 + k * .095 + v * .16, e = r - R;
    float w = max(.0105 - k * .0015, .55 / uPx);
    vec3 hue = s == 0 ? uAcc : s == 1 ? turn(uAcc, .85) : turn(uAcc, -.85);
    float core = exp(-pow(e / w, 2.)), glow = exp(-abs(e) * 30.) * (.18 + min(1., abs(v) * 3.)) * .6;
    c = over(light(mix(hue, vec3(1), .55) * core + hue * glow), c);
  }
  return c * smoothstep(.985, 1.01, r);
}` };

export const RECORD: FxScene = { extent: EXTENT, paint: `
vec4 paint(vec2 p){
  float r = length(p), a = atan(p.y, p.x), aa = .8 / uPx, R = 1.36;
  float body = smoothstep(.985, .985 + aa * 2., r) * smoothstep(R + aa, R - aa, r);
  float fine = smoothstep(18., 60., uPx), track = sin(r * 210. + .8 * sin(a + uT * 1.9)) * fine;
  float gap = smoothstep(.012, .002, abs(r - 1.115)) + smoothstep(.012, .002, abs(r - 1.235));
  float q = a + .05 * track;
  float fan = pow(abs(cos(q - .7)), 18.) + .75 * pow(abs(cos(q + .55)), 34.) + .35 * pow(abs(cos(q - 2.1)), 60.);
  float wob = .5 + .5 * sin(a - uT * 1.9);
  vec3 c = GOLD * (.20 + .06 * track + fan * (1.15 + .25 * wob)) + vec3(1., .93, .76) * pow(fan, 2.6) * .5;
  c *= 1. - gap * .5; c = mix(c, GOLD * vec3(.42, .30, .2), smoothstep(1.02, 1.0, r) * .8);
  float lip = smoothstep(.03, .0, abs(r - R + .02)); c += GOLD * lip * (.35 + fan * .7);
  float scratch = pow(noise(vec2((a - uT * 1.9) * 26., r * 3.)), 14.) * fine; c += scratch * .5;
  return solid(film(c), body);
}` };

export const LAUREL: FxScene = { extent: EXTENT, paint: `
float leaf(vec2 q, float len, float wid){ q.y -= len * .5; float t = q.y / len; if (abs(t) > .5) return 0.; float w = wid * pow(max(0., cos(t * PI)), .8) * (1. - t * .35); float x = q.x / max(w, 1e-3); return max(0., 1. - x * x) * (1. - .35 * exp(-pow(q.x / (wid * .16), 2.))) ; }
float high(vec2 p){
  float r = length(p), a = atan(abs(p.x), -p.y), h = 0., x = (r - 1.055) / .055; h = max(h, sqrt(max(0., 1. - x * x)) * .9);
  float s = .255, i0 = floor((a - .28) / s + .5);
  for (float k = -1.; k <= 1.; k++) { float i = i0 + k; if (i < 0. || i > 8.) continue;
    float b = .28 + i * s, R = 1.135; vec2 c = vec2(sin(b), -cos(b)) * R, tan_ = vec2(cos(b), sin(b)), out_ = vec2(sin(b), -cos(b)), v = vec2(abs(p.x), p.y) - c;
    vec2 l = vec2(dot(v, out_), dot(v, tan_)); float g = 1. - i * .035, sway = .05 * sin(uT * 1.3 + i * .7);
    h = max(h, leaf(rot(.62 + sway) * l, .34 * g, .058 * g) * .95); h = max(h, leaf(rot(-.42 - sway) * (l + vec2(.03, 0)), .27 * g, .046 * g) * .8); }
  return h; }
vec4 paint(vec2 p){
  float e = max(.006, .7 / uPx), h = high(p); if (h <= 0.) return vec4(0);
  vec3 n = normalize(vec3(h - high(p + vec2(e, 0)), h - high(p + vec2(0, e)), e * 11.));
  float a = atan(p.y, p.x); vec3 c = metal(n, GOLD, .5 * sin(uT * .5));
  c += vec3(1., .9, .65) * pow(sat(cos(a - uT * .9)), 40.) * .55 * n.z;
  c = mix(c * vec3(.5, .36, .22), c, smoothstep(.0, .35, h));
  return solid(c, smoothstep(.02, .14, h) * smoothstep(.985, 1., length(p)));
}` };
