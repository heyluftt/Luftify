import type { FxScene } from "../engine";
import { drift } from "../banners/bannerSims";
import { SCENERY } from "./shared";

/**
 * Water below the horizon (q.y = 0): `ripple` says which part of the sky a point
 * mirrors, `wet` turns that colour into sea. Scenes call their sky only once,
 * a second call doubles the shader's build time.
 */
const SEA = `
float surf(vec2 w){ return noise(w + vec2(uT * .35, uT * .5)) + .5 * noise(w * 2.3 - vec2(uT * .4, -uT * .3)); }
vec2 ripple(vec2 q, out vec2 n, out vec2 w){ float d = -q.y, z = .34 / (d + .035); w = vec2(q.x * z * 5.5, z * 9.); float h[3]; for (int i = 0; i < 3; i++) h[i] = surf(w + vec2(i == 1 ? .06 : 0., i == 2 ? .06 : 0.)); n = vec2(h[1] - h[0], h[2] - h[0]) / .06 * smoothstep(0., .10, d + .02);
  return vec2(q.x + n.x * (.010 + .030 * d), max(.006, d * .9 + n.y * (.018 + d * .10))); }
vec3 wet(vec3 c, vec2 q, vec2 n, vec2 w, vec2 lamp, vec3 shine, vec3 deep){ float d = -q.y, near = smoothstep(0., .8, d); c = mix(c, deep, .26 + .52 * near - .16 * sat(n.y * .5));
  float x = q.x - lamp.x, lane = exp(-pow(x / (.055 + d * .42), 2.)), flash = smoothstep(.25, 1.35, n.y + n.x * sign(x) * -.35 + (noise(w * 3.1 + uT) - .5) * .9); return c + shine * lane * (flash * 1.25 + .16) * (1. - near * .45); }
`;

export const SUNSET: FxScene = { extent: 1, sim: drift, paint: `${SCENERY}${SEA}
vec2 sun(){ return vec2(side * .30, .115); }
vec3 sky(vec2 q){
  vec2 v = q - sun(); float r = length(v * vec2(.62, 1.)), up = sat(q.y / 1.25);
  vec3 c = mix(vec3(1., .47, .20), vec3(.93, .27, .34), smoothstep(0., .30, up)); c = mix(c, mix(vec3(.46, .20, .52), uAcc * .6, .22), smoothstep(.18, .62, up)); c = mix(c, mix(vec3(.10, .09, .27), uAcc * .24, .25), smoothstep(.5, 1.1, up)); c += vec3(1., .55, .18) * exp(-r * 2.6) * .85;
  float t = uT * .008; vec2 g = vec2(q.x * .8, 1.) / (q.y * 1.15 + .30); g = g * vec2(1.35, 1.9) + vec2(t * 3., t); vec2 to = vec2(sun().x - q.x, .5) * .13; float warp = fbm(g * .9 + 4.); float a = fbm(g * vec2(1., 1.6) + warp * 1.1), b = fbm((g + to) * vec2(1., 1.6) + warp * 1.1);
  float den = smoothstep(.47, .74, a) * smoothstep(.02, .24, q.y) * .95, lit = sat(.42 + (a - b) * 3.6); vec3 hot = mix(vec3(1., .70, .32), vec3(1., .36, .34), smoothstep(.1, .75, q.y)); vec3 dim = mix(vec3(.42, .13, .28), vec3(.17, .10, .28), smoothstep(.1, .8, q.y)); vec3 k = mix(dim, hot * 1.25, pow(lit, 1.5)); k += vec3(1., .66, .30) * exp(-r * 3.4) * (1. - den) * 1.1; c = mix(c, k, den);
  return c; }
float isle(float x){ return .20 * smoothstep(-.55, -1.15, x / side * 1.55) * pow(peaks(x * 1.1 + 1.2, 5.), 1.2) + .10 * smoothstep(.78, 1.05, x / side) * peaks(x * 1.9, 9.); }
vec4 paint(vec2 p){
  vec2 q = frame(p, .02); q.x -= uData[1].x * .03; q.y += .34; vec2 s = sun(), n, w, r = q; if (q.y <= 0.) r = ripple(q, n, w); vec3 c = sky(r); float h = isle(q.x + (q.y > 0. ? 0. : (noise(vec2(q.x * 20., q.y * 60. + uT * 2.)) - .5) * .03));
  if (q.y > 0.) { float d = length(q - s); vec3 ball = mix(vec3(1., .58, .20), vec3(1., .96, .74), smoothstep(-.16, .12, q.y - s.y)); c = mix(c, ball * 1.7, cut(.145 - d)); c += vec3(1., .66, .30) * exp(-max(0., d - .145) * 9.) * .55; c = mix(c, mix(vec3(.24, .09, .21), vec3(.86, .36, .27), .32 * exp(-q.y * 7.)), cut(h - q.y)); }
  else { c = wet(c, q, n, w, s, vec3(1., .72, .36) * 1.5, vec3(.10, .055, .16)); c = mix(c, vec3(.13, .055, .14), smoothstep(-.02, .02, h * .8 + q.y) * .75); }
  c += vec3(1., .50, .24) * .30 * exp(-abs(q.y) * 26.);
  vec2 b = q - vec2(s.x - side * .19 + .025 * sin(uT * .05), -.055 + .004 * sin(uT * .9)); b = rot(.035 * sin(uT * .7)) * b; float hull = max(abs(b.x) - .060 - b.y * .7, max(b.y - .016, -b.y - .012)); float mast = max(abs(b.x - .004) - max(.0013, pw * .5), abs(b.y - .10) - .092); float sail = max(max(.022 - b.y, b.x + .002), -(b.x + .064 * (1. - (b.y - .022) / .155))); sail = max(sail, b.y - .177); float jib = max(max(.026 - b.y, .010 - b.x), b.x - .010 - .044 * (1. - (b.y - .026) / .125)); jib = max(jib, b.y - .150);
  c = mix(c, vec3(.13, .05, .10), max(cut(-hull), max(cut(-mast), max(cut(-sail), cut(-jib)) * .93)));
  return vec4(film(c * .98) + grain(p), 1.);
}` };

export const MOONLIT: FxScene = { extent: 1, sim: drift, paint: `${SCENERY}${SEA}
vec2 moon(){ return vec2(side * .34, .80); }
vec3 sky(vec2 q){
  vec2 m = moon(); float r = length(q - m); vec3 tone = mix(vec3(.10, .20, .40), uAcc * .5, .35); vec3 c = mix(tone * .95, vec3(.012, .021, .055), smoothstep(0., 1.05, q.y)); c += mix(vec3(.55, .70, 1.), uAcc, .25) * (exp(-r * 2.5) * .34 + exp(-r * 8.) * .22);
  float disc_ = cut(.185 - r); c += (starry(q, 22., .76) + starry(q + 4., 11., .76)) * (1. - disc_) * smoothstep(.2, .55, r) * smoothstep(.04, .4, q.y);
  if (r < .20) { vec2 v = (q - m) / .185; float z = sqrt(max(0., 1. - dot(v, v))); vec2 s = v / (.62 + .5 * z); float sea_ = smoothstep(.40, .66, fbm(s * 1.9 + 5.3)), rough = fbm(s * 7. + 2.); float pit = 0.; for (float i = 0.; i < 9.; i++) { vec2 at = (h22(vec2(i, 3.)) - .5) * 1.5; float R = mix(.05, .16, pow(h1(i + 4.), 2.)), d = length(s - at) / R; pit += exp(-pow((d - 1.) / .22, 2.)) * .13 - (1. - smoothstep(.6, 1., d)) * .10; }
    vec3 k = mix(vec3(.98, .97, .92), vec3(.60, .66, .76), sea_ * .72) * (.80 + .30 * rough + pit) * (.70 + .34 * z); c = mix(c, k * 1.12, disc_); }
  float t = uT * .010; vec2 g = vec2(q.x * .62 + t * 2.2, q.y * 2.3); float warp = fbm(g * 1.2 + 2.), a = fbm(g * vec2(1.3, 1.7) + warp * 1.3), b = fbm((g + (m - q) * vec2(.10, .22)) * vec2(1.3, 1.7) + warp * 1.3); float den = smoothstep(.46, .74, a) * smoothstep(.05, .32, q.y) * smoothstep(1.5, .9, q.y); float glow = exp(-r * 2.1); vec3 k = tone * .42 + mix(vec3(.80, .88, 1.), uAcc, .22) * (glow * (.24 + 1.15 * sat((a - b) * 3.4 + .12)) + glow * glow * .5 * (1. - den)); return mix(c, k, den * .90); }
float coast(float x){ float a = x / side; return .13 * pow(peaks(x * .8 + 2., 3.), 1.6) * smoothstep(.75, -.1, a) + .30 * smoothstep(-.52, -.86, a) * (.55 + .5 * peaks(x * 2.2, 8.)); }
vec4 paint(vec2 p){
  vec2 q = frame(p, .10); q.x -= uData[1].x * .03; q.y += .40; vec2 m = moon(), n, w, r = q; if (q.y <= 0.) r = ripple(q, n, w); vec3 c = sky(r); vec2 house = vec2(-side * .80, 0.); house.y = coast(house.x) - .012; vec2 lamp = house + vec2(0., .205);
  if (q.y <= 0.) c = wet(c, q, n, w, m, mix(vec3(.86, .92, 1.), uAcc, .12) * 1.05, vec3(.010, .022, .052));
  float a = uT * .55, turn_ = cos(a); vec2 v = q - lamp; float beam = 0.; if (q.y > 0.) { float ahead = v.x * sign(turn_), along = max(ahead, 0.), len = abs(turn_) * 2.6 + .05; beam = step(0., ahead) * exp(-pow(v.y / (.010 + along * .055 / max(.25, abs(turn_))), 2.)) * exp(-along / len * 2.4) * smoothstep(.05, .5, abs(turn_)); }
  c += vec3(1., .88, .62) * beam * .30; if (q.y <= 0.) c += vec3(1., .82, .5) * exp(-pow((q.x - lamp.x) / .05, 2.)) * .16 * exp(q.y * 5.) * noise(vec2(q.x * 14., q.y * 50. + uT * 2.)) * (.4 + .6 * pow(abs(sin(a)), 6.));
  float bank = coast(q.x + (q.y > 0. ? 0. : (noise(vec2(q.x * 16., q.y * 50. + uT * 1.6)) - .5) * .05)), land = q.y > 0. ? cut(bank - q.y) : smoothstep(-.03, .02, bank * .7 + q.y) * .82; vec3 stone = mix(vec3(.010, .017, .032), vec3(.06, .10, .17) + uAcc * .03, exp(-max(q.y, 0.) * 12.) * smoothstep(-.6, .2, q.x / side)); c = mix(c, stone, land);
  vec2 l = q - house; float wall = mix(.022, .013, sat(l.y / .18)); float body = cut(wall - abs(l.x)) * step(0., l.y) * cut(.182 - l.y); vec3 plaster = mix(vec3(.12, .15, .21), vec3(.46, .53, .66), smoothstep(-.8, 1., l.x / wall)) * mix(1., .30, step(.5, fract(l.y * 11.))); c = mix(c, plaster, body); float room = cut(.0115 - abs(l.x)) * cut(.0135 - abs(l.y - .203)), roof = cut(.016 * (1. - (l.y - .216) / .026) - abs(l.x)) * step(.216, l.y) * step(l.y, .242), deck = cut(.018 - abs(l.x)) * cut(.0035 - abs(l.y - .186)); c = mix(c, vec3(.02, .03, .05), max(roof, deck)); c = mix(c, vec3(1.4, 1.1, .66), room);
  float flash = pow(abs(sin(a)), 14.); c += vec3(1., .84, .54) * (exp(-length(v) * 26.) * (.35 + .8 * flash) + .0035 / (length(v) + .03) * (.5 + flash)); c += mix(vec3(.10, .17, .30), uAcc * .3, .4) * .34 * exp(-abs(q.y - .01) * 20.) * (.5 + .7 * noise(vec2(q.x * 1.6 - uT * .06, 4.)));
  return vec4(film(c * 1.22) + grain(p), 1.);
}` };

export const REEF: FxScene = { extent: 1, sim: drift, paint: `${SCENERY}
float web(vec2 g){ vec2 w = vec2(noise(g * .9 + uT * .22), noise(g * .9 + 7. - uT * .19)); float a = 1. - abs(noise(g * 1.5 + w * 1.6 + uT * .14) * 2. - 1.), b = 1. - abs(noise(g * 2.1 - w * 1.4 - uT * .17 + 5.) * 2. - 1.); return pow(a * .55 + b * .5, 7.) * 1.7; }
float fish(vec2 v, float s, float beat){ v /= s; float bend = .16 * sin(beat + v.x * 2.4) * smoothstep(.4, -1.2, v.x); v.y -= bend; float body = abs(v.y) - .30 * sqrt(max(0., 1. - pow(v.x * .98, 2.))) * (1. - .28 * v.x * -1. * step(v.x, 0.)); float tail = max(abs(v.y) - .34 * sat((-v.x - .78) / .42), max(-v.x - 1.32 + abs(v.y) * -.35, v.x + .78)); return min(body, tail) * s; }
vec4 paint(vec2 p){
  vec2 q = frame(p, .10); q.x += uData[1].x * .05; vec3 lit = mix(vec3(.16, .74, .82), uAcc, .34), blue = mix(vec3(.018, .20, .36), uAcc * .30, .30), dark = vec3(.004, .035, .085) + uAcc * .010; vec2 src = vec2(-side * .10, 1.75), v = q - src; float ang = atan(v.x, -v.y), d = length(v);
  vec3 c = mix(dark, blue, smoothstep(-1., .55, q.y)); c = mix(c, lit, pow(smoothstep(-.25, 1.35, q.y), 1.7) * .82); c += lit * exp(-pow(d / 1.05, 2.)) * .75;
  float up = (1.06 - q.y); if (q.y > .30) { vec2 g = vec2((q.x - src.x) / (up + .20), 1.3 / (up + .20)) * 1.25; c += mix(lit, vec3(1.), .7) * web(g * 1.1) * smoothstep(.30, 1., q.y) * .75; }
  float rays = 0.; for (float i = 0.; i < 3.; i++) rays += noise(vec2(ang * (8. + i * 9.) + i * 5. + uT * .05, uT * (.08 + i * .05))) / (1.5 + i); rays = smoothstep(.50, 1.12, rays) * smoothstep(3.1, .5, d); c += mix(lit, vec3(1.), .35) * rays * .52;
  for (float i = 0.; i < 3.; i++) { float base = -.42 - i * .20, h = base + (.46 - i * .08) * pow(peaks(q.x * (.75 + i * .28) + i * 5.3, i + 2.), 1.5) * smoothstep(.0, .95, abs(q.x / side + .16 - i * .2)); float rough = fbm(q * (6. + i * 3.) + i * 9.); h += (rough - .5) * .10; vec3 k = mix(blue * .85, dark * .9, i * .42 + .1); k += lit * (.20 - i * .05) * smoothstep(.16, 0., h - q.y) * (.35 + rough); c = mix(c, k + lit * rays * .10, cut(h - q.y)); }
  float floor_ = -.80 + .05 * noise(vec2(q.x * 1.3, 2.)); if (q.y < floor_ + .03) { float z = 1. / (floor_ - q.y + .16); vec2 g = vec2(q.x * z * .8, z * 1.8); vec3 sand = mix(dark * 1.4, mix(vec3(.30, .52, .52), lit, .4) * .52, smoothstep(6.4, 1.8, z)); sand += mix(lit, vec3(1.), .4) * web(g) * .42 * smoothstep(6.2, 2.5, z); c = mix(c, sand, smoothstep(.03, -.03, q.y - floor_)); }
  for (float i = 0.; i < 26.; i++) { float far = step(13., i), t = uT * (.040 + far * -.012) + far * .4; vec2 mid = vec2(mod(t + .25 + far * .35, 1.5) * 2.7 - 1.65, 0.); mid.x *= side * .72; mid.y = .12 + .30 * far + .16 * sin(t * 7. + far * 2.); vec2 at = mid + (h22(vec2(i, 4.)) - .5) * vec2(1.05, .46) + .030 * vec2(sin(uT * .8 + i * 1.7), cos(uT * .7 + i * 2.3)); float s = mix(.034, .058, h1(i + 5.)) * (1. - far * .38); vec2 w = q - at; if (dot(w, w) > .02) continue; w = rot(.16 * cos(t * 7. + i)) * w; float e = fish(w, s, uT * 9. + i * 2.); vec3 k = mix(dark * 1.4, blue * 1.4, .3 + .5 * far); k = mix(k, mix(lit, vec3(1.), .5), smoothstep(-.1, .28, w.y / s) * .55 + .35 * exp(-pow((w.y / s - .05) / .05, 2.))); c = mix(c, k, cut(-e) * mix(.96, .62, far)); }
  for (float i = 0.; i < 9.; i++) { float left = step(i, 4.), x0 = (left > .5 ? -1. : 1.) * side * mix(.68, 1.02, h1(i + 2.)), tall = mix(.75, 1.55, h1(i + 7.)), y = q.y + 1.05; if (y > tall) continue; float bend = .13 * sin(y * 2.1 + uT * .55 + i) * y, x = q.x - x0 - bend; if (abs(x) > .14) continue; float stem = cut(.006 - abs(x)); float n = floor(y * 13.), f = fract(y * 13.), way = mod(n, 2.) * 2. - 1.; vec2 l = vec2(x * way, (f - .5) / 13. - x * way * .42); float leaf = cut(.0125 * sqrt(sat(l.x / .020)) * sat((.098 - l.x) / .070) * smoothstep(tall, tall - .3, y) * 1.3 - abs(l.y)) * step(0., l.x); vec3 k = mix(vec3(.004, .040, .055), mix(vec3(.05, .34, .27), lit, .3), smoothstep(.25, 1.7, y) * .75 + rays * .3); c = mix(c, k, max(stem, leaf)); }
  for (float i = 0.; i < 20.; i++) { float z = h1(i + 1.); vec2 at = vec2((h1(i + 3.) * 2. - 1.) * side + .04 * sin(uT * .6 + i), mod(h1(i + 9.) * 2.2 + uT * mix(.03, .09, z), 2.2) - 1.1); float r = mix(.004, .015, z * z), e = length(q - at); c += mix(lit, vec3(1.), .6) * (exp(-pow((e - r) / max(.0022, pw), 2.)) * .45 + exp(-pow(length(q - at - vec2(-r, r) * .35) / (r * .35), 2.)) * .7) * step(.3, z) + lit * exp(-e * e / .00002) * .5 * step(z, .3); }
  return vec4(film(c * 1.18) + grain(p), 1.);
}` };
