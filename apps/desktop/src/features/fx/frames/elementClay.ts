import type { FxScene } from "../engine";
import { FRAME, TOOLS } from "./elementGlsl";

export const KINTSUGI: FxScene = { ...FRAME, paint: `${TOOLS}
// winkel, neigung, knick, start: ein riss je zeile
const vec4 CRACK[12] = vec4[12](vec4(.35, .10, .05, -9.), vec4(1.22, -.16, .07, -9.), vec4(2.02, .13, -.06, -9.), vec4(2.95, -.07, -.08, -9.), vec4(3.78, .15, .05, -9.), vec4(4.72, -.12, .06, -9.), vec4(5.50, .09, -.07, -9.),
  vec4(1.22, .24, .0, -.15), vec4(2.95, .30, .0, .05), vec4(4.72, .26, .0, -.30), vec4(5.50, -.24, .0, .10), vec4(.35, -.26, .0, .15));
vec4 paint(vec2 p){
  float r = length(p); if (r < .80 || r > 1.6) return vec4(0);
  vec4 c = solid(vec3(0), max(sink(p, r, .985, .14) * .65, r > 1.3 ? drop(p, 1.375) : 0.)); if (r < .96) return c;
  vec2 d = p / r, side = vec2(-d.y, d.x); float a = atan(p.y, p.x), W = .195, x = (r - 1.18) / W, wob = noise(p * 9.) * .65 + noise(p * 21.) * .35 - .5, sum = 0., open = 9., id = 0., run = 0.; vec2 dir = vec2(0);
  for (int i = 0; i < 12; i++) { vec4 k = CRACK[i]; float from = k.w, bend = k.z * abs(x - .1), slope = k.y + k.z * sign(x - .1);
    float da = a - k.x - k.y * (from < -2. ? x : x - from) - (from < -2. ? bend : 0.) - (from < -2. ? 0. : CRACK[i < 8 ? 1 : i < 9 ? 3 : i < 10 ? 5 : i < 11 ? 6 : 0].y * from) + wob * .085; da -= TAU * floor(da / TAU + .5);
    if (from < -2.) { float turn_ = da < 0. ? da + TAU : da; if (turn_ < open) { open = turn_; id = float(i); } }
    float tilt = r * slope / W, D = da * r / sqrt(1. + tilt * tilt), end = max(0., from < -2. ? 0. : (from - x) * W), q = length(vec2(D, end)), e = exp(-q * 52.);
    sum += e; dir += e * sign(D) * normalize(side - d * tilt); float t = fract(uT * .11 + h1(float(i)) ); run += e * exp(-pow((x + 2.2 - t * 9.) / .5, 2.)); }
  float seam = -log(max(sum, 1e-6)) / 52.; run /= max(sum, 1e-5); dir /= max(sum, 1e-5);
  // zwei fehlende stücke, ganz mit gold gefüllt
  for (int i = 0; i < 2; i++) { float w = i == 0 ? 2.52 : 5.98; vec2 v = p - vec2(cos(w), sin(w)) * (i == 0 ? 1.40 : 1.385); float q = length(v) - (i == 0 ? .125 : .10) + wob * .09; if (q < seam) { dir = v / max(length(v), .01) * smoothstep(-.09, .01, q); seam = max(q, .008); } }
  float slip = (h1(id + 2.) - .5) * .040, R1 = 1.372 + slip, half_ = max(.017 + .034 * sat(wob + .25) * (.6 + .6 * sat(x)), .95 / uPx), gold = smoothstep(half_ + .7 / uPx, half_ - .7 / uPx, seam);
  float body = ring(r, .985, mix(R1, 1.382, gold)); if (body <= 0.) return c;
  float sway = .3 * sin(uT * .3), lip = smoothstep(.50, 1.02, x + slip * 3.) - smoothstep(-.62, -1.02, x);
  vec3 n = normalize(vec3(d * lip * 1.5 + (h22(vec2(id, 4.)) - .5) * .26 + (p - d * 1.18) * .5, 1.));
  float beat = fract(uT / 8.5 + .55), wave = exp(-pow((mod(a + beat * 11. + PI, TAU) - PI) * 1.3, 2.)) * smoothstep(0., .08, beat) * smoothstep(.62, .45, beat), glow = run * .55 + wave * .75;
  // hasenfell: feine läufe von der lippe nach innen
  float pool = noise(p * 3.2 + id * 3.), fur = noise(vec2(a * 13. + id * 5. + pool, r * 4.)) * .72 + noise(vec2(a * 47., r * 7.)) * .28;
  vec3 pure = max(mix(vec3(lum(uAcc)), uAcc, 1.45), uAcc * .4), ink = pure * pure * .055 + vec3(.010, .011, .016);
  float lit = smoothstep(.36, 1.02, fur * .80 + x * .58 + pool * .34 - .06), day = sat(dot(n, normalize(vec3(SUN, .9))));
  vec3 k = mix(ink, pure * (.42 + .30 * pool), lit * lit) * (.45 + .9 * day); k = mix(k, mix(pure, vec3(.95, .80, .60), .5) * (.35 + .7 * day), smoothstep(.80, .98, x) * .75);
  // ein fenster spiegelt sich, kein ring
  vec3 l = spin(mirror(n), sway); float pane = smoothstep(.30, .40, l.y - .25 * l.x) * smoothstep(.98, .86, l.y - .25 * l.x) * smoothstep(-.80, -.62, l.x) * smoothstep(.34, .20, l.x);
  k += vec3(.92, .96, 1.) * (pane * .62 + pow(sat(dot(n, normalize(vec3(-.30, .42, .86)))), 60.) * .38 + .05 * day) + pure * .30 * smoothstep(.35, .9, -l.y) * abs(lip);
  k *= (.35 + .65 * smoothstep(0., .045, seam - half_)) * (.55 + .45 * smoothstep(-1., -.72, x));
  k += vec3(1., .52, .14) * glow * .9 * exp(-max(seam - half_, 0.) * 19.);
  // goldlack, gewölbt
  float u = sat(seam / half_); vec3 m = normalize(vec3(dir * u * 1.1 + n.xy * .5 + vec2(-.10, .17) + wob * .4, .75)); float g = room(spin(mirror(m), sway * 1.4));
  vec3 lack = film(vec3(1., .62, .18) * (g * 1.05 + .30) + vec3(1., .74, .34) * (glow * .95 + pow(sat(g - 1.), 1.5) * .6));
  return over(solid(mix(film(k * 1.2), lack, gold), body), c);
}` };
