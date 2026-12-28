import type { FxScene } from "../engine";
import { drift } from "../banners/bannerSims";
import { SCENERY } from "./shared";

export const AURORA_LAKE: FxScene = { extent: 1, sim: drift, paint: `${SCENERY}
vec3 curtains(vec2 q){
  vec3 dir = normalize(vec3(q.x * .62, q.y * .62 + .13, 1.)), c = vec3(0); float shake = h2(gl_FragCoord.xy);
  vec3 low = mix(vec3(.16, 1., .58), uAcc, .30), mid = mix(vec3(.12, .82, .86), uAcc, .5), top = mix(vec3(.66, .24, .95), turn(uAcc, 1.), .4);
  for (float i = 0.; i < 18.; i++) { float h = (i + shake) / 18.; vec2 g = dir.xz / dir.y * (.50 + h * .42); g.x += uT * .012;
    g += .55 * (vec2(noise(g * .8 + uT * .035), noise(g * .8 + 9. - uT * .03)) - .5); float n = noise(vec2(g.x * .85, g.y * 1.5 + 3.)); float band = pow(1. - abs(n * 2. - 1.), 13.);
    float rays = .25 + 1.1 * pow(noise(vec2(g.x * 8. + uT * .10, g.y * 3.)), 1.6); vec3 hue = mix(low, mix(mid, top, smoothstep(.35, .95, h)), smoothstep(.08, .5, h));
    c += hue * band * rays * exp(-h * 2.5) * smoothstep(0., .10, h); }
  return c * .43 * smoothstep(-.02, .20, q.y); }
vec3 heaven(vec2 q){
  vec3 c = mix(vec3(.030, .075, .125), vec3(.008, .016, .042), smoothstep(0., 1.1, q.y)); c += mix(vec3(.05, .22, .20), uAcc * .22, .4) * exp(-q.y * 3.2);
  vec3 a = curtains(q); float dim = 1. - sat(lum(a) * 1.3); c += (starry(q, 24., .74) + starry(q + 7., 12., .74) * 1.2) * dim * vec3(.88, .94, 1.); return c + a; }
float far(float x){ return .02 + .40 * pow(peaks(x * .72 + 4., 2.), 1.9) * (.55 + .45 * smoothstep(.1, 1.5, abs(x - .2))); }
vec3 view(vec2 q){
  vec3 c = heaven(q); float h = far(q.x), e = h - q.y; if (e > -pw) { float slope = far(q.x + .02) - h; vec2 r = vec2(q.x * 7. + q.y * 5., q.y * 9.); float rock = fbm(r), snow = smoothstep(.02, .30, q.y - .05 + (rock - .5) * .30);
      vec3 k = mix(vec3(.018, .034, .060), mix(vec3(.20, .34, .42), uAcc * .55, .3), snow * (.42 + .75 * sat(slope * 14. + rock - .15))); k = mix(k, vec3(.05, .17, .18) + uAcc * .05, exp(-q.y * 9.) * .75); c = mix(c, k, cut(e)); }
  float hill = .035 + .060 * noise(vec2(q.x * 1.6, 7.)) + .055 * smoothstep(.5, 1.7, abs(q.x)); float id = floor(q.x * 34.), tree = 0.;
  for (float i = -1.; i <= 1.; i++) { float n = id + i, x = (n + .5 + (h1(n) - .5) * .7) / 34., tall = mix(.035, .115, h1(n + 9.)) * (.6 + .6 * smoothstep(.3, 1.4, abs(x))), up = (q.y - hill + .01) / tall; if (up > 0. && up < 1.) { float w = (1. - up) * tall * .30 * (.55 + .55 * fract(up * 5.2)); tree = max(tree, cut(w - abs(q.x - x))); } }
  c = mix(c, vec3(.006, .014, .020) + .010 * uAcc, max(tree, cut(hill - q.y))); return c; }
vec4 paint(vec2 p){
  vec2 q = frame(p, .12); q.x -= uData[1].x * .04; q.y += .42; float d = max(-q.y, 0.); vec2 r = q;
  if (q.y <= 0.) { float z = 1. / (d + .05); vec2 w = vec2(q.x * z * 1.4, z * 2.4); float n = noise(w + vec2(uT * .22, uT * .5)) - .5, m = noise(w * vec2(2.7, 3.1) - vec2(uT * .3, 0.)) - .5; r = vec2(q.x + (n * .9 + m * .5) * (.012 + d * .10), max(.004, d * 1.18 + (n + m) * d * .28)); }
  vec3 c = view(r); if (q.y <= 0.) c = c * (.80 - d * .55) + mix(vec3(.10, .5, .4), uAcc, .4) * .05 * smoothstep(.10, 0., d);
  c += mix(vec3(.10, .34, .30), uAcc * .4, .4) * .28 * exp(-abs(q.y - .012) * 22.) * (.5 + .6 * noise(vec2(q.x * 1.7 - uT * .05, 2.)));
  return vec4(film(c * 1.22) + grain(p), 1.);
}` };

export const NEBULA: FxScene = { extent: 1, sim: drift, paint: `${SCENERY}
vec4 paint(vec2 p){
  vec2 q = frame(p, 0.), lean = uData[1].xy * vec2(.05, .04); vec2 heart = vec2(side * .24, .10), s = (rot(-.35) * (q - heart + lean)) * vec2(.82, 1.12); float t = uT * .010;
  vec2 w = vec2(fbm(s * 1.25 + vec2(t, 3.)), fbm(s * 1.25 + vec2(8., -t))) - .47; vec2 v = vec2(fbm(s * 1.7 + w * 1.5 + 1.7), fbm(s * 1.7 + w * 1.5 + 9.2 + t)) - .47;
  float gas = fbm(s * 1.5 + v * 1.25 + 20.), fine = fbm(s * 5.6 + v * 1.9 + 4.), dust = fbm(s * 2.1 - v * 1.3 + 31.); float near = exp(-dot(s, s) * .62), wide_ = exp(-dot(s * vec2(.45, .9), s * vec2(.45, .9)) * .8);
  float cloud = smoothstep(.30, .78, gas + (fine - .5) * .32) * (.20 + wide_), lane = smoothstep(.44, .68, dust + (fine - .5) * .25);
  vec3 cool = mix(vec3(.10, .52, .74), uAcc, .55), rose = mix(vec3(.96, .22, .42), turn(uAcc, 1.4), .35), gold = vec3(1., .66, .34);
  vec3 hue = mix(rose, cool, smoothstep(.36, .62, v.x + .47 + (s.x) * .10)); hue = mix(hue, gold, smoothstep(.55, 1., near * (1. - lane * .5)) * .75);
  vec3 c = vec3(.010, .012, .030) + uAcc * .012; float shine = starry(q + lean * .3, 26., .78) * .7 + starry(q + lean * .6 + 5., 14., .78); c += shine * mix(vec3(1.), vec3(.75, .86, 1.), .5) * (1. - cloud * .55);
  c += hue * cloud * (.22 + 1.05 * pow(fine, 1.4) * 1.6) * (.42 + .95 * near); float rim = exp(-pow((dust + (fine - .5) * .25 - .47) / .035, 2.)); c += mix(gold, hue, .45) * rim * cloud * (.18 + .75 * near);
  c *= mix(vec3(1.), vec3(.13, .09, .12), lane * smoothstep(.05, .5, cloud + near * .5) * .92); c += (gold * .34 + hue * .30) * pow(near, 3.4) * (1. - lane * .75);
  for (float i = 0.; i < 13.; i++) { bool core = i < 8.; vec2 at = core ? heart - lean * 1.4 + (vec2(h1(i + 1.), h1(i + 22.)) - .5) * vec2(.62, .50) : vec2((h1(i + 3.) * 2. - 1.) * side, h1(i + 31.) * 1.8 - .9) - lean * 3.; vec2 d = q - at; float r = length(d), b = core ? mix(.25, 1., pow(h1(i + 50.), 2.)) : .8; b *= .82 + .18 * sin(uT * (.7 + h1(i)) + i * 2.);
    d = rot(.38) * d; float spike = exp(-abs(d.x) / max(.0016, pw * .6)) * exp(-abs(d.y) * 21.) + exp(-abs(d.y) / max(.0016, pw * .6)) * exp(-abs(d.x) * 21.); vec3 k = mix(vec3(.80, .90, 1.), vec3(1., .86, .70), step(.6, h1(i + 60.))); c += k * b * (exp(-r * r / max(.00005, pw * pw)) * 1.3 + spike * .62 + .0030 / (r + .012) * .55); }
  return vec4(film(c * 1.35) + grain(p), 1.);
}` };
