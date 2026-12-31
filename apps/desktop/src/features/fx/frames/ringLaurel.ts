import type { FxScene } from "../engine";
import { FRAME, RING_KIT } from "./ringBase";
import { laurel } from "./ringSims";

export const LAUREL: FxScene = { ...FRAME, sim: laurel, paint: `${RING_KIT}
float gleam, flip_; vec2 flip2 = vec2(1.);
vec3 gilt(vec3 n, float k){ n.x *= flip_; n = normalize(n); vec3 q = spin(glance(n), .25 * sin(uT * .45)); float day = sat(dot(n, normalize(vec3(SUN.xy, .35)))), s = studio(q) * .8 + day * day * .75;
  vec3 c = mix(vec3(.70, .31, .05), vec3(1., .74, .28), sat(.12 + s)) * (.60 + s * 1.12) + vec3(1., .90, .62) * pow(sat(s - .8), 1.5) * .8 + vec3(1., .76, .36) * gleam * (.2 + 1.1 * day);
  return film(c * k); }
void leaf(vec2 v, vec2 way, float len, float wid, float dim, inout vec4 c, inout float dark_){
  vec2 across = vec2(way.y, -way.x); float x = dot(v, across), t = dot(v, way) / len; if (t < -.15 || t > 1.15 || abs(x) > wid + .09) return;
  float u = sat(t), w = wid * sin(PI * pow(u, .72)) * (1.04 - .2 * u), out_ = max(max(-t, t - 1.) * len, 0.), d = length(vec2(max(abs(x) - w, 0.), out_)) + min(abs(x) - w, 0.) * .85;
  float s = exp(-max(d, 0.) / .022) * .75; c.rgb *= 1. - s; dark_ = max(dark_, s); float a = edge(d); if (a <= 0.) return;
  float q = x / max(w, .004), rib = exp(-pow(x / max(.0075, .6 / uPx), 2.)), fine = smoothstep(60., 110., uPx);
  float veins = sin((t * len - abs(x) * .9) * 150.) * .11 * fine * smoothstep(1., .5, abs(q)) * (1. - rib);
  vec3 n = vec3(across * (q * .95 - sign(x) * .52 * (1. - rib)) + way * ((u - .45) * .75 + veins), .92);
  c = over(solid(gilt(n, dim * (.82 + .3 * rib) * (1. - .30 * smoothstep(.72, 1., abs(q)))), a), c); }
// geschliffener stein in goldfassung
vec4 stone(vec2 k){
  float l = length(k), d = l - .118; vec2 u = k / max(l, .001); vec3 pure = rich(uAcc);
  float claw = pow(abs(cos(atan(k.y, k.x) * 2.)), 26.) * .024; float q = (l - .101) / .019; if (d > claw + .03) return vec4(0);
  if (l > .086) { vec3 n = normalize(vec3(u * clamp(q, -1., 1.) * flip2, .75)); return solid(gilt(n, 1.05), edge(d - claw)); }
  float way = atan(k.y, k.x), s8 = TAU / 8., id = floor(way / s8 + .5), m = id * s8; vec2 e = vec2(cos(m), sin(m)); float h = dot(k, e), across = abs(dot(k, vec2(-e.y, e.x)));
  bool table = h < .040; vec3 n = table ? vec3(0., 0., 1.) : normalize(vec3(e * (across > (h - .040) * .75 ? .85 : .50) + vec2(-e.y, e.x) * sign(dot(k, vec2(-e.y, e.x))) * .28, 1.));
  vec3 r_ = spin(glance(n), uT * .22); float s = studio(r_), mate = h1(id + (table ? 20. : across > (h - .040) * .75 ? 9. : 0.)), under = noise(k * 34. + vec2(uT * .25, 0.));
  vec3 c = mix(pure * pure * .10, pure, sat(s * .55 + mate * .45 + (table ? under * .5 : 0.))) * (.45 + .75 * s) + mix(pure, vec3(1), .7) * (pow(sat(s - .7), 2.) * .6 + smoothstep(.006, .0, abs(h - .040)) * .30);
  c += vec3(1.) * smoothstep(.020, .006, length(k - vec2(-.030, .038))) * .85;
  return vec4(film(c * 1.1), 1.); }
vec4 paint(vec2 p){
  float r = length(p); if (r < .8 || r > 1.6) return vec4(0);
  flip_ = p.x < 0. ? -1. : 1.; int half_ = p.x < 0. ? 12 : 0; vec2 q = vec2(abs(p.x), p.y); float b = atan(q.x, -q.y), a = atan(p.y, p.x); vec4 c = vec4(0); float dark_ = 0.;
  gleam = uData[6].y * exp(-pow((b - uData[6].x) * 3.2, 2.));
  float stem = abs(r - 1.105) - .020 * smoothstep(2.75, .3, b); if (b < 2.6) { float x = (r - 1.105) / .022; c = solid(gilt(vec3(q / r * x, sqrt(max(.05, 1. - x * x))), .8), edge(stem)); }
  float step_ = .232, i0 = floor((b - .30) / step_);
  for (float j = 0.; j < 3.; j++) { float i = i0 - j + 1.; if (i < 0. || i > 9.) continue;
    float at = .30 + i * step_, g = 1. - .032 * i, sway = uData[(half_ + int(i)) / 4][(half_ + int(i)) % 4]; vec2 out_ = vec2(sin(at), -cos(at)), up = vec2(cos(at), sin(at)), v = q - out_ * 1.11;
    if (dot(v, v) > .23) continue;
    float o1 = .70 + sway, o2 = -.36 - sway * .7, o3 = .19 + sway * .5;
    leaf(v, up * cos(o1) + out_ * sin(o1), .43 * g, .084 * g, .88, c, dark_);
    leaf(v, up * cos(o2) + out_ * sin(o2), .34 * g, .066 * g, .82, c, dark_);
    leaf(v - up * .02, up * cos(o3) + out_ * sin(o3), .41 * g, .078 * g, 1.10, c, dark_);
  }
  vec2 k = p - vec2(0., -1.165); if (dot(k, k) < .17) {
    // zwei blätter halten den stein
    gleam += uData[6].y * .25; vec2 w = q - vec2(.05, -1.165);
    leaf(w, normalize(vec2(1., -.42)), .27, .062, .92, c, dark_); leaf(w, normalize(vec2(1., .10)), .25, .055, 1., c, dark_);
    float s = exp(-max(length(k + vec2(-.012, .016)) - .125, 0.) / .022) * .75; c.rgb *= 1. - s; dark_ = max(dark_, s); flip2.x = flip_; c = over(stone(k), c); }
  float flash = uData[6].y; vec2 tip = vec2(sin(uData[6].x) * 1.27, -cos(uData[6].x) * 1.27);
  vec4 spark = light(vec3(1., .92, .72) * star(q - tip, .30) * flash * flash * .9) * smoothstep(1.58, 1.4, r);
  return over(spark, over(c, vec4(0, 0, 0, dark_ * .62)));
}` };
