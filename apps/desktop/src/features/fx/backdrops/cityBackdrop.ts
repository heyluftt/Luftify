import type { FxScene } from "../engine";
import { drift } from "../banners/bannerSims";
import { SCENERY } from "./shared";

export const HARBOUR_CITY: FxScene = { extent: 1, sim: drift, paint: `${SCENERY}
vec3 glowing(){ return mix(vec3(1., .52, .26), uAcc, .34); }
vec3 air(vec2 q){ vec3 c = mix(mix(vec3(.30, .16, .28), uAcc * .42, .45), vec3(.012, .016, .048), smoothstep(-.05, 1.05, q.y)); c += glowing() * .30 * exp(-q.y * 3.4); vec2 g = vec2(q.x * .6 + uT * .008, q.y * 1.9); float a = fbm(g * 1.7 + fbm(g * 1.3) * 1.2); c = mix(c, mix(vec3(.24, .15, .26), uAcc * .34, .4) * (1.3 - q.y * .7), smoothstep(.44, .78, a) * .55 * smoothstep(1.4, .5, q.y)); return c + starry(q, 17., .80) * .5 * smoothstep(.55, 1., q.y); }
// a: farbe, w: deckkraft
vec4 block(vec2 q, float l){
  float cells = 6.4 - l * 1.25, x = q.x * cells + l * 17.3, id = floor(x), f = fract(x); float split = mix(.32, .68, h1(id + 3.)); float half_ = step(split, f); float n = id * 2. + half_ + l * 50.; float a = half_ > .5 ? split : 0., b = half_ > .5 ? 1. : split; vec2 u = vec2((f - a) / (b - a), q.y);
  float wide_ = (b - a) / cells, mid = exp(-pow(((id + (a + b) * .5 - l * 17.3) / cells - side * .22) / (side * .48), 2.)); float tall = mix(.10, .34, h1(n)) + mid * mix(.05, .78, pow(h1(n + 4.), 1.7)) * (1. - l * .25); float kind = h1(n + 8.), top = tall; float in_ = abs(u.x - .5) * 2.;
  if (kind < .25) top -= .045 * step(.62, in_); else if (kind < .36) top += .020 * step(in_, .72) + .035 * step(in_, .40) + .10 * smoothstep(.12, 0., in_); else if (kind < .55) top -= .03 * step(.8, in_) + .03 * step(.5, in_); float pole = kind > .88 ? cut(max(.0022, pw * .6) - abs(u.x - .5) * wide_) * step(tall, q.y) * step(q.y, tall + .12) : 0.; float e = min(top - q.y, (.5 - abs(u.x - .5)) * wide_ + .004); float in2 = cut(top - q.y); if (in2 + pole <= 0.) return vec4(0);
  float haze = mix(.55, .06, l / 2.); vec3 k = mix(vec3(.016, .021, .045) + .012 * vec3(u.x), air(vec2(q.x, .12)), haze); k += glowing() * .16 * exp(-q.y * 7.) * (1. - l * .25);
  float rows = mix(62., 42., l / 2.), cols = max(4., floor(wide_ * mix(70., 48., l / 2.))); vec2 g = vec2(u.x * cols, q.y * rows), w = floor(g), z = fract(g) - .5; float floor_ = h1(w.y * 3.1 + n), on = step(mix(.60, .34, floor_), h2(w + n * 3.7)); float strip = step(.88, floor_) * step(.35, kind); on = max(on * step(.12, h1(n + 2.)), strip); on *= step(.035, top - q.y) * step(abs(u.x - .5), .46); float blink = step(.965, h2(w + n)) * step(.5, sin(uT * .5 + h2(w) * 30.)); on = max(on - blink, 0.);
  float soft = max(.08, rows * pw); float pane = smoothstep(.36 + soft, .36 - soft, abs(z.x)) * smoothstep(.30 + soft, .30 - soft, abs(z.y)); float tint = h2(w * .37 + n); vec3 hue = tint < .62 ? vec3(1., .74, .40) : tint < .86 ? vec3(1., .90, .72) : mix(vec3(.55, .80, 1.), uAcc, .5); k += hue * on * pane * mix(.28, .92, h2(w + 9.)) * mix(.62, 1., l / 2.); k += mix(uAcc, vec3(1.), .25) * exp(-abs(q.y - top + .008) / max(.004, pw)) * step(.82, h1(n + 11.)) * .42;
  if (pole > 0.) { float red = exp(-length(vec2((u.x - .5) * wide_, q.y - tall - .12)) * 80.); k = mix(k, vec3(.03, .03, .05), 1. - in2) + vec3(1., .16, .10) * red * 2.2 * (.25 + .75 * smoothstep(.2, .9, sin(uT * 1.6 + n))); }
  return vec4(k, max(in2, pole)); }
vec3 town(vec2 q){ vec3 c = air(q); for (float l = 0.; l < 3.; l++) { vec4 b = block(q + vec2(uData[1].x * .02 * (l + 1.), l * .035), l); c = mix(c, b.rgb, b.a); } return c; }
vec4 paint(vec2 p){
  vec2 q = frame(p, .02); q.y += .50; float d = max(-q.y, 0.), a = 0., b = 0.; bool dry = q.y > 0.; vec3 c = vec3(0);
  if (!dry) { float z = 1. / (d + .06); vec2 w = vec2(q.x * z * 1.9, z * 3.6); a = noise(w + vec2(uT * .3, uT * .9)) - .5; b = noise(w * vec2(2.9, 2.6) + vec2(-uT * .5, uT * 1.3)) - .5; }
  for (float i = 0.; i < 4.; i++) { if (dry && i > .5) break; float k = (i + h2(gl_FragCoord.xy + i)) / 4. - .5; c += town(dry ? q : vec2(q.x + (a * .8 + b * .5) * (.012 + d * .085), max(.002, d * 1.12 + (a + b) * d * .30 + k * (.05 + d * .42)))); }
  if (!dry) c = c / 4. * (.92 - d * .75) + mix(vec3(.01, .015, .04), uAcc * .05, .5) + glowing() * .06 * smoothstep(.12, .42, a + b) * exp(-d * 5.);
  float quay = cut(.018 - abs(q.y - .006)); c = mix(c, vec3(.018, .018, .032), quay);
  for (float i = -1.; i <= 1.; i++) { float n = floor(q.x * 7.) + i, x = (n + .5) / 7.; vec2 v = q - vec2(x, .046); float r = length(v * vec2(1., q.y > 0. ? 1. : .0)); c += vec3(1., .76, .46) * (q.y > 0. ? exp(-r * 60.) * .85 + .0016 / (r + .012) : exp(-abs(v.x + (noise(vec2(q.y * 60. + uT * 2., n)) - .5) * .03) * 55.) * exp(q.y * 5.) * .34); }
  float road = exp(-pow((q.y - .022) / max(.0038, pw), 2.)); for (float i = 0.; i < 2.; i++) { float x = q.x * (i > .5 ? -1. : 1.) + uT * .11, n = floor(x * 4. + i * .5), f = fract(x * 4. + i * .5) - .5; c += (i > .5 ? vec3(1., .16, .10) : vec3(1., .95, .82)) * road * exp(-abs(f - (h1(n) - .5) * .6) * 46.) * step(.38, h1(n + 5.)) * 1.5; }
  return vec4(film(c * 1.32) + grain(p), 1.);
}` };
