import type { FxScene } from "../engine";
import { drift, petals, rain, smoke, spheres } from "./bannerSims";

const STARS: FxScene = { extent: 1, sim: drift, paint: `
vec4 paint(vec2 p){
  float A = uRes.x / uRes.y; vec2 lean = uData[1].xy * vec2(.10, .07); vec3 c = vec3(0);
  vec2 q = rot(-.42) * (p + lean * .25); float way = exp(-pow((q.y + .1 + .22 * sin(q.x * .8)) / .62, 2.));
  float dust = fbm(vec3(q * 1.7 + uT * .012, uT * .03)), lane = fbm(q * 3.1 + 7.);
  c += mix(uAcc, turn(uAcc, 1.0), dust) * way * smoothstep(.34, .85, dust) * .85 * smoothstep(.72, .38, lane);
  c += turn(uAcc, -.8) * smoothstep(.55, .95, fbm(p * 1.1 + 20.)) * .18;
  for (float l = 0.; l < 4.; l++) {
    float s = 15. - l * 3.1; vec2 g = (rot(l * .6) * (p + lean * (1. + l * 1.3)) + vec2(uT * .006 * (l + 1.), l * 3.7)) * s, id = floor(g), f = fract(g) - .5;
    float keep = step(.55 + l * .07 - way * .22, h2(id + l * 31.)); vec2 at = (h22(id + 9.) - .5) * .7; float d = length(f - at) / s;
    float size = mix(.0030, .0085, pow(h2(id + 3.), 6.)) * (1. + l * .28), tw = .62 + .38 * sin(uT * (1. + 2.4 * h2(id + 5.)) + h2(id) * 40.);
    vec3 hue = mix(vec3(1), mix(vec3(1., .82, .62), uAcc, step(.5, h2(id + 7.))), .55); float g0 = max(size, .75 / uPx);
    c += hue * keep * tw * (exp(-d * d / (g0 * g0)) * (.45 + .28 * l) + size * .10 / (d + .02) * step(2., l));
  }
  for (float i = 0.; i < 5.; i++) { vec2 at = vec2((h1(i + 2.) * 2. - 1.) * A * .92, h1(i + 8.) * 1.7 - .8) - lean * (4. + i); vec2 v = p - at; float tw = .35 + .65 * pow(.5 + .5 * sin(uT * (.5 + h1(i)) + i * 2.), 2.), d = length(v);
    float cross_ = exp(-abs(v.x) * 170.) * exp(-abs(v.y) * 15.) + exp(-abs(v.y) * 170.) * exp(-abs(v.x) * 15.); c += mix(uAcc, vec3(1), .7) * tw * (exp(-d * d / .00022) + cross_ * .8 + .0025 / (d + .02)); }
  float k = uT / 6.5, id = floor(k), f = fract(k) * 5.5; vec2 dir = normalize(vec2(-1., -.34 - .3 * h1(id))), from = vec2(A * (.3 + .8 * h1(id + 4.)), .95 - .5 * h1(id + 5.)); vec2 v = p - from - dir * f * A * 1.6;
  float along = dot(v, -dir), side = abs(dot(v, vec2(-dir.y, dir.x))); c += mix(uAcc, vec3(1), .8) * step(0., along) * exp(-along * 3.4) * exp(-pow(side / (.006 + .6 / uPx), 2.)) * smoothstep(1., .75, f) * step(f, 1.);
  return light(c);
}` };

const DUST: FxScene = { extent: 1, sim: drift, paint: `
vec4 paint(vec2 p){
  float A = uRes.x / uRes.y; vec2 src = vec2(-A * .75 + uData[1].x * .25, 1.9), v = p - src; float ang = atan(v.x, -v.y), d = length(v);
  float rays = 0.; for (float i = 0.; i < 3.; i++) rays += noise(vec2(ang * (7. + i * 9.) + i * 7. + uT * .05 * (i + 1.), uT * (.09 + i * .04))) / (1.6 + i); rays = smoothstep(.52, 1.15, rays);
  float haze = fbm(vec3(p * vec2(1.3, 2.2) - vec2(uT * .05, uT * .02), uT * .06)); vec3 warm = mix(uAcc, vec3(1., .90, .72), .55);
  vec3 c = warm * rays * (.35 + 1.1 * haze) * smoothstep(3.6, .9, d) * 1.15 + warm * .10 * smoothstep(3.2, .8, d);
  for (float l = 0.; l < 4.; l++) { float s = 7.5 - l * 1.55; vec2 flow = vec2(uT * (.035 + l * .02), uT * .02 * sin(l * 2. + 1.)) + .07 * vec2(noise(vec2(uT * .3 + l, p.y * 1.5)), noise(vec2(p.x * 1.5, uT * .27 + l * 3.)));
    vec2 g = (p + flow - uData[1].xy * .05 * (l + 1.)) * s + l * 11.3, id = floor(g); for (float k = 0.; k < 2.; k++) { vec2 iid = id + k * 57.; vec2 at = .5 + (h22(iid) - .5) * .62 + .13 * vec2(sin(uT * .6 + h2(iid) * 9.), cos(uT * .5 + h2(iid) * 7.)); float dd = length(fract(g) - at) / s;
      float blur = mix(.004, .038, pow(h2(iid + 2.), 5.)) * (.6 + l * .28); blur = max(blur, .8 / uPx); float glint = .30 + .70 * pow(.5 + .5 * sin(uT * (1. + h2(iid + 4.) * 2.) + h2(iid) * 30.), 3.);
      float m = smoothstep(blur, blur * .35, dd) * min(1., .012 / blur + .18) + exp(-dd * dd / (blur * blur * 5.)) * .12; c += mix(warm, vec3(1), .35) * m * glint * (.35 + 1.3 * rays) * step(.32, h2(iid + 6.)); } }
  return light(c);
}` };

const RIDGES: FxScene = { extent: 1, sim: drift, paint: `
float land(float x, float row){ float k = row * .37, env = .22 + .78 * exp(-x * x * .55); float beat = exp(-fract(uT * .9 - row * .055) * 3.4);
  float v = pow(noise(vec2(x * 2.6 + k * 3., row * .8 + uT * .55)), 1.6) * .62 + noise(vec2(x * 7. - k * 9., row + uT * 1.2)) * .20 + noise(vec2(x * 17., row * 3. + uT * 2.6)) * .065; return v * env * (.55 + .8 * beat); }
vec4 paint(vec2 p){
  float travel = uT * .35, sub = fract(travel), first = floor(travel); vec4 c = vec4(0);
  for (float i = 0.; i < 13.; i++) { float z = i + 1. - sub, near = 1. / (1. + z * .22), row = first + i; float x = p.x / near * .62 + uData[1].x * z * .06, base = -1.12 + 1.42 * (1. - near) * 1.28;
    float h = land(x, row), y = base + h * near * .95; float slope = (land(x + .01, row) - h) / .01 * .59, e = (p.y - y) / sqrt(1. + slope * slope); float lit = pow(near, .8) * smoothstep(0., 1.4, z) * smoothstep(13., 9., z);
    vec3 hue = mix(uAcc, turn(uAcc, .95), sat(h * 1.5 + i * .035)); float w = max(.0085 * near, .6 / uPx);
    float line = exp(-pow(e / w, 2.)); vec3 k = mix(hue, vec3(1), .30 + .4 * sat(h * 1.3)) * line * lit * 1.15 + hue * exp(-max(e, 0.) * 26.) * step(0., e) * lit * .26;
    c = over(c, light(k)); float under = smoothstep(.0, -1.2 / uPx, e); c = over(c, solid(hue * .10 + hue * exp(e * 7.) * .26 * lit, under * .72 * smoothstep(0., 1.2, z))); }
  return c;
}` };

const AURORA: FxScene = { extent: 1, sim: drift, paint: `
vec4 paint(vec2 p){
  vec3 c = vec3(0); p.x += uData[1].x * .10;
  for (float i = 0.; i < 4.; i++) { float s = i * 5.3, y0 = -.55 + i * .27 + .30 * (noise(vec2(p.x * .75 + s + uT * .045, uT * .07 + s)) - .5) * 2. + .10 * sin(p.x * 2.3 + uT * .22 + s);
    float fold = p.x + .30 * noise(vec2(p.x * 1.6 + s, uT * .13)); float e = p.y - y0, ray = .30 + .95 * pow(noise(vec2(fold * 11. + s * 3. + uT * .16, uT * .35 + s)), 1.7) + .35 * pow(noise(vec2(fold * 31. - uT * .3, s + uT * .5)), 2.);
    float tall = .32 + .55 * noise(vec2(fold * 2.2 + s, uT * .16)); float v = smoothstep(-.10, .07, e) * exp(-max(e, 0.) / tall) * ray * (.35 + .9 * noise(vec2(p.x * .9 - uT * .06, s + 3.)));
    float k = sat(e / (tall * 1.7)); vec3 hue = mix(turn(uAcc, -.75), uAcc, smoothstep(0., .35, k)); hue = mix(hue, turn(uAcc, 1.1), smoothstep(.35, 1., k)); c += hue * v * (1.05 - i * .13) + mix(hue, vec3(1), .55) * exp(-pow(e / .05, 2.)) * ray * .16; } c = mix(c, vec3(lum(c)), .14);
  vec2 g = p * 17., id = floor(g); float d = length(fract(g) - .5 - (h22(id) - .5) * .6) / 17.; c += step(.86, h2(id + 2.)) * exp(-d * d / .00002) * .55 * (.5 + .5 * sin(uT * 2. + h2(id) * 20.));
  return light(c);
}` };

const BOKEH: FxScene = { extent: 1, sim: drift, paint: `
vec4 paint(vec2 p){
  float A = uRes.x / uRes.y; vec4 c = vec4(0);
  for (float i = 0.; i < 26.; i++) { float z = h1(i + 1.7), r = mix(.045, .30, pow(z, 1.8)); vec2 at = vec2(mod(h1(i) * 2.6 + uT * mix(.012, .045, z) * (h1(i + 5.) > .5 ? 1. : -1.), 2.6) - 1.3, h1(i + 3.) * 2.2 - 1.1 + .09 * sin(uT * (.2 + .2 * h1(i + 7.)) + i));
    at.x *= A; at -= uData[1].xy * r * 1.6; vec2 v = p - at, eye = normalize(at + 1e-3) * dot(normalize(at + 1e-3), v); float cat = 1. + .22 * sat(length(at / vec2(A, 1.)) - .35); v = v + eye * (cat - 1.);
    float a = atan(v.y, v.x) + .3, hex = mix(1., cos(PI / 7.) / cos(mod(a + 20. * TAU, TAU / 7.) - PI / 7.), .0), d = length(v) / (r * hex), soft = max(1.6 / (uPx * r), .035); float in_ = 1. - smoothstep(1. - soft, 1. + soft, d); if (in_ <= 0.) continue;
    float rim = smoothstep(.72, .97, d), pulse = .55 + .45 * sin(uT * (.3 + .5 * h1(i + 11.)) + i * 2.4); float pick = h1(i + 21.); vec3 hue = pick < .4 ? uAcc : pick < .62 ? turn(uAcc, .38) : pick < .82 ? turn(uAcc, -.55) : mix(vec3(1., .86, .66), uAcc, .2);
    vec3 k = mix(hue, vec3(1), .20) * (.36 + .40 * rim) * mix(1.7, .85, z) * pulse; c = c + light(k * in_) * (1. - c.a * .35); }
  return c;
}` };

const PETALS: FxScene = { extent: 1, sim: petals, paint: `
vec4 paint(vec2 p){
  vec4 c = vec4(0);
  for (int i = 0; i < 20; i++) { vec4 d = uData[i]; float far = float(i % 5) / 4., s = mix(.23, .10, far), blur = far > .9 ? .22 : far < .1 ? .16 : .045; vec2 v = p - d.xy; if (dot(v, v) > s * s * 1.7) continue;
    v = rot(d.z) * v / s; float turn_ = cos(d.w), side = sign(turn_), sq = mix(.34, 1., abs(turn_)); v.y /= sq; float curl = .24 * sin(d.w * .7 + float(i)); v.y += curl * v.x * v.x;
    float t = (v.x + 1.) * .5, w = .60 * pow(sat(t), .55) * pow(sat(1. - t), .30) * 1.32, notch = .16 * exp(-pow(v.y / .13, 2.)); float e = max(abs(v.y) - w, v.x - .96 + notch); e = max(e, -v.x - 1.);
    float aa = max(blur, 1.4 / (uPx * s)); float a = 1. - smoothstep(-aa, aa * .55, e); if (a <= 0.) continue;
    vec3 n = normalize(vec3(-curl * v.x * 1.7, -v.y * .85, 1.)); float l = sat(dot(n, normalize(vec3(-.35, .65 * side, .7)))); vec3 pale = mix(uAcc, vec3(1., .95, .96), .62), deep = mix(uAcc, turn(uAcc, -.3), .5) * .82;
    vec3 k = mix(deep, pale, smoothstep(-.9, .75, v.x)); k *= .50 + .62 * l; k = mix(k, pale, (1. - abs(turn_)) * .35); float vein = exp(-abs(v.y) * 26.) + .45 * exp(-abs(abs(v.y) - w * .5) * 30.); k -= vein * .055 * smoothstep(.12, .05, blur);
    k += pale * pow(l, 9.) * .24; c = over(c, solid(sat(k), a * mix(.96, .55, far))); }
  return c;
}` };

const RAIN: FxScene = { extent: 1, sim: rain, paint: `
vec4 drop(vec2 v, float r){
  float d = length(v) / r; if (d > 1.12) return vec4(0); vec3 n = vec3(v / r, sqrt(max(0., 1. - d * d))); float in_ = 1. - smoothstep(1. - 1.8 / (uPx * r), 1. + .2 / (uPx * r), d);
  float inv = smoothstep(.75, -.85, n.y); vec3 k = mix(uAcc * .10, mix(uAcc, vec3(1), .52), pow(inv, 1.7)) ; float rim = smoothstep(.60, 1., d); k *= 1. - rim * .55 * smoothstep(-.3, .7, n.y);
  float spec = smoothstep(.93, .985, dot(n, normalize(vec3(-.38, .52, .76)))), arc = smoothstep(.62, .80, d) * smoothstep(.99, .88, d) * smoothstep(-.45, -.95, n.y); k += spec * 1.1 + arc * .55 * mix(uAcc, vec3(1), .7);
  return solid(sat(k), in_ * mix(.42, .92, max(rim, max(inv * .8, spec)))); }
vec4 paint(vec2 p){
  vec4 c = vec4(0); float wiped = 1.;
  for (int i = 0; i < 26; i++) { vec4 d = uData[i]; vec2 v = p - d.xy; float wob = sin(p.y * 7. + float(i) * 1.3) * .012; float up = v.y; if (abs(v.x) < d.z * 1.5 && up > 0.) { float t = exp(-up * 2.6) * d.w; float w = d.z * mix(.62, .25, sat(up)); float tr = smoothstep(w, w * .5, abs(v.x + wob * sat(up * 5.))); wiped = min(wiped, 1. - tr * step(.12, d.w)); c = over(c, solid(mix(uAcc, vec3(1), .5), tr * t * .15)); }
    v.y *= v.y > 0. ? mix(1., .60, d.w) : 1.; c = over(drop(v * (1. + .10 * noise(vec2(float(i), 3.))), d.z), c); }
  for (float l = 0.; l < 2.; l++) { float s = mix(8., 15., l); vec2 g = p * s + l * 9.7, id = floor(g), at = (h22(id + l) - .5) * .55; float life = fract(h2(id + 4.) + uT * .035), r = mix(.07, .30, pow(h2(id + 8.), 2.)) * smoothstep(0., .25, life) * smoothstep(1., .92, life) / s; if (h2(id + 1.) > .5 && wiped > .5 && r > .4 / uPx) c = over(c, drop((fract(g) - .5 - at) / s, r)); }
  float mist = fbm(p * 2.4 + vec2(uT * .02, 0.)); return over(c, solid(mix(uAcc, vec3(1), .6), .075 * mist * wiped));
}` };

const SMOKE: FxScene = { extent: 1, sim: smoke, paint: `
vec2 dens(vec2 p){ vec2 s = vec2(0); for (int i = 0; i < 26; i++) { vec4 d = uData[i]; vec2 v = p - d.xy; float g = exp(-dot(v, v) / (d.z * d.z) * 1.25) * abs(d.w); if (d.w > 0.) s.x += g; else s.y += g; } return s; }
vec4 paint(vec2 p){
  vec2 q = p + 40.5; float t = uT * .16 + 9.; for (float i = 1.; i < 4.; i++) { vec2 w = vec2(noise(vec3(q * 1.9 * i, t + i)), noise(vec3(q * 1.9 * i + 31., t - i))) - .5; q += w * .42 / i; }
  float fine = fbm(vec3(q * 3.6, t * 1.7)); q -= 40.5; vec2 d = dens(q); float s = (d.x + d.y); float body = s * (.42 + 1.15 * fine); vec2 e = vec2(.045, .06); float ahead = dot(dens(q + e), vec2(1)); float shade = sat(.62 + (s - ahead) * 1.5);
  vec3 a = uAcc, b = turn(uAcc, 1.35); vec3 hue = mix(b, a, d.x / max(s, 1e-3)); vec3 k = mix(hue * .42, mix(hue, vec3(1), .40), shade * smoothstep(.1, 1., body)); float edge = exp(-pow((body - .30) / .10, 2.)); k += hue * edge * .22;
  return solid(sat(k * 1.12), smoothstep(.07, .95, body) * .88);
}` };

const SPHERES: FxScene = { extent: 1, sim: spheres, paint: `
vec4 paint(vec2 p){
  vec4 c = vec4(0); vec3 floor_ = vec3(0);
  for (int i = 0; i < 11; i++) { vec4 d = uData[i]; vec2 v = p - vec2(d.x + d.z * .35, -1.0); float h = max(0., d.y + 1. - d.z); vec3 hue = turn(uAcc, (h1(d.w) - .5) * 1.9); floor_ += hue * exp(-pow(v.x / (d.z * (.55 + h)), 2.)) * exp(-abs(v.y) * 7.) * .55 / (1. + h * 4.); }
  for (int i = 0; i < 11; i++) { vec4 d = uData[i]; vec2 v = (p - d.xy) / d.z; float r = length(v); if (r > 1.05) continue; vec3 n = vec3(v, sqrt(max(0., 1. - r * r))); vec3 hue = turn(uAcc, (h1(d.w) - .5) * 1.9); float fres = pow(1. - n.z, 2.7);
    vec3 thru = refract(vec3(0, 0, -1), n, .67); float back = smoothstep(-.35, .75, -thru.y * 1.6 - n.y * .2); vec2 in2 = v + thru.xy * 1.25; vec3 k = mix(hue * .16, hue * .78, back);
    float swirl = noise(vec3(in2 * 1.5 + d.w * 7., d.w + uT * .07)); k = mix(k, turn(hue, .9) * .75, smoothstep(.48, .74, swirl) * .55 * n.z); float caustic = exp(-dot(v - vec2(.34, -.44), v - vec2(.34, -.44)) * 6.5); k += mix(hue, vec3(1), .5) * caustic * .75;
    vec3 rr = mirror(n); k += studio(rr) * (.10 + fres * .95) * vec3(1); k += smoothstep(.965, .992, dot(n, normalize(vec3(-.42, .56, .71)))) * .95; k += mix(hue, vec3(1), .4) * smoothstep(.86, .99, r) * .35;
    float a = 1. - smoothstep(1. - 1.6 / (uPx * d.z), 1. + .3 / (uPx * d.z), r); c = over(solid(film(k * 1.08), a * mix(.80, .97, max(fres, caustic))), c); }
  return over(c, light(floor_));
}` };

const SILK: FxScene = { extent: 1, sim: drift, paint: `
float cloth(vec2 p){ vec2 q = rot(-.38) * p; float t = uT * .14; vec2 w = vec2(noise(q * .75 + t), noise(q * .75 + 9. - t)); q += (w - .5) * 1.7; float h = sin(q.x * 3.3 + w.y * 5. + t * 3.) * .36 + sin(q.x * 6.7 - q.y * 1.7 + w.x * 6. - t * 4.) * .15 + noise(q * vec2(4.5, 1.1) + t) * .24;
  vec2 v = p - uData[0].xy; float d = length(v); h += uData[0].z * (sin(d * 15. - uT * 6.) * .05 * exp(-d * 3.2) - .32 * exp(-d * d * 7.)); return h; }
vec4 paint(vec2 p){
  float e = .012, h = cloth(p); vec2 g = vec2(cloth(p + vec2(e, 0)) - h, cloth(p + vec2(0, e)) - h) / e; vec3 n = normalize(vec3(-g * .52, 1.));
  vec3 L = normalize(vec3(-.45, .62, .64)), H = normalize(L + vec3(0, 0, 1)); float dif = sat(dot(n, L)), t = dot(n, normalize(vec3(.90, .42, 0))); float sheen = pow(sat(1. - t * t), 14.) * pow(sat(dot(n, H)), 5.);
  vec3 deep = uAcc * uAcc * .20, mid = uAcc * .72, shot = turn(uAcc, -.6); vec3 c = mix(deep, mid, pow(dif, 2.6)); c = mix(c, shot * .7, pow(1. - n.z, 1.4) * .75); c += mix(uAcc, vec3(1), .62) * sheen * .20 + mix(uAcc, vec3(1), .5) * pow(sat(dot(n, H)), 60.) * .34;
  float fine = smoothstep(60., 160., uPx); c *= 1. - fine * .05 * (sin(p.x * uPx * 1.7) * sin(p.y * uPx * 1.7)); c *= .74 + .5 * smoothstep(-.5, .5, h);
  return solid(film(c * 1.12), .93);
}` };

/** Keys from PROFILE_EFFECTS. */
export const BANNER_SCENES: Record<string, FxScene> = {
  stars: STARS, sparkle: DUST, waves: RIDGES, veil: AURORA, lights: BOKEH, petals: PETALS, rain: RAIN, smoke: SMOKE, spheres: SPHERES, silk: SILK,
};
