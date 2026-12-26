import type { FxScene } from "../engine";
import { EXTENT } from "./ringFrames";

export const ORBIT: FxScene = { extent: EXTENT, paint: `
vec4 ball(vec2 v, float R, vec3 tint){ v /= R; float d = dot(v, v); if (d > 1.3) return vec4(0); vec3 n = vec3(v, sqrt(max(0., 1. - d)));
  float l = sat(dot(n, normalize(vec3(-.55, .6, .55)))), b = noise(vec2(n.y * 7. + noise(n.xy * 5. + uT * .2), n.x * 1.5));
  vec3 c = tint * (.10 + 1.05 * l) * (.72 + .5 * b) + mix(tint, vec3(1), .5) * pow(1. - n.z, 3.) * l * .9; return solid(film(c * 1.2), 1. - smoothstep(1. - 1.8 / (uPx * R), 1. + .4 / (uPx * R), sqrt(d))); }
vec4 paint(vec2 p){
  float tilt = .40 + .05 * sin(uT * .35), sq = .27; vec2 q = rot(tilt) * p; float r = length(p); float er = length(vec2(q.x, q.y / sq)), a = atan(q.y / sq, q.x);
  bool front = q.y < 0.; float seen = front ? 1. : smoothstep(.99, 1.01, r);
  float band = smoothstep(1.16, 1.18, er) * smoothstep(1.555, 1.53, er); float grain = noise(vec2(er * 58., 2.)) * .55 + noise(vec2(er * 21., 7.)) * .55;
  float gap = smoothstep(.012, .022, abs(er - 1.405)); float ice = pow(noise(vec2((a + uT * .5 / er) * 40., er * 60.)), 5.) * smoothstep(20., 50., uPx);
  float lit = .55 + .45 * cos(a - 2.4); float dark_ = 1. - .8 * smoothstep(.95, .7, abs(q.x)) * (front ? 0. : 1.) * smoothstep(1.3, 1.0, r);
  vec3 c = mix(uAcc, turn(uAcc, .7), sat((er - 1.16) / .4)) * (.35 + .75 * grain) * (.45 + lit) + vec3(1) * ice * .9;
  vec4 ring = solid(film(c * dark_ * 1.2), band * gap * (.45 + .5 * grain) * seen);
  float b = -uT * .55, z = sin(b); vec2 at = vec2(cos(b), z * sq) * 1.355, at2 = vec2(cos(b * 1.7 + 2.), sin(b * 1.7 + 2.) * sq) * 1.50;
  vec4 planet = ball(rot(-tilt) * (q - at), .105 * (1. - .16 * z), turn(uAcc, -.5)); if (z > 0.) planet *= smoothstep(.99, 1.01, r);
  vec4 moon = ball(rot(-tilt) * (q - at2), max(.034, 1.5 / uPx), vec3(.85, .88, .95)); if (at2.y > 0.) moon *= smoothstep(.99, 1.01, r);
  vec3 n; float w = wide(.018, .8); vec4 t = tube(p, 1. + w, w, n); vec4 base = solid(metal(n, uAcc, 0.), t.z);
  vec4 o_ = front ? over(ring, base) : over(base, ring); return over(z > 0. ? o_ : planet, z > 0. ? planet * (front ? 0. : 1.) : over(moon, o_)) + (z > 0. ? moon * (1. - o_.a) : vec4(0));
}` };

export const COMET: FxScene = { extent: EXTENT, paint: `
vec3 comet(vec2 p, float R, float v, float size, vec3 tint){
  float r = length(p), a = atan(p.y, p.x), head = uT * v, back = fract((head - a) * sign(v) / TAU) * TAU; float e = r - R - .02 * sin(back * 3. - uT * 2.) * back;
  float open = (.010 + back * .030) * size, streak = .45 + .9 * noise(vec2(back * 7. - uT * 3.5, e / open * 1.6 + 5.));
  float tail = exp(-pow(e / max(open, .7 / uPx), 2.)) * exp(-back * .95) * streak, ion = exp(-pow((e - back * .035 * size) / max(open * .35, .5 / uPx), 2.)) * exp(-back * 1.4);
  vec2 h = vec2(cos(head), sin(head)) * R; float d = length(p - h), g = .026 * size; vec3 hot = mix(tint, vec3(1), .85);
  return tint * tail * 1.25 + turn(tint, .6) * ion * .6 + hot * exp(-d * d / (g * g)) * 1.5 + tint * .010 * size / (d + .03); }
vec4 paint(vec2 p){
  float r = length(p); vec3 c = comet(p, 1.10, 1.25, 1., uAcc) + comet(p, 1.27, -.72, .62, turn(uAcc, .9)) + comet(p, 1.17, .83, .4, turn(uAcc, -.7));
  c += uAcc * exp(-pow((r - 1.015) / max(.007, .6 / uPx), 2.)) * .55;
  return light(c * smoothstep(.98, 1.01, r) * smoothstep(1.6, 1.45, r));
}` };

export const ECLIPSE: FxScene = { extent: EXTENT, paint: `
vec4 paint(vec2 p){
  float r = length(p); vec2 d = p / max(r, 1e-3); float e = max(r - 1.0, 0.);
  float sweep = noise(vec3(d * 1.6, uT * .07)), rays = fbm(vec3(d * 4.2, e * 1.1 - uT * .09)), thin = noise(vec3(d * 17., e * 1.4 - uT * .12));
  float reach = .055 + .26 * pow(sweep, 1.7), corona = exp(-e / reach) * (.35 + 1.25 * pow(rays, 1.5) + .45 * thin * thin);
  vec3 warm = mix(vec3(1., .95, .88), uAcc, sat(.25 + e * 2.6)); vec3 c = warm * corona * 1.05;
  c += mix(vec3(1., .35, .22), uAcc, .45) * exp(-pow((r - 1.012) / .014, 2.)) * smoothstep(.45, .8, noise(vec3(d * 6., uT * .2))) * 1.3;
  c += vec3(1) * exp(-pow((r - 1.004) / max(.006, .6 / uPx), 2.)) * .8;
  float b = 1.05 + uT * .16; vec2 at = vec2(cos(b), sin(b)) * 1.01; vec2 v = p - at; float q = length(v), pulse = .85 + .15 * sin(uT * 1.7);
  vec2 l = rot(-.5) * v; float flare = exp(-abs(l.y) * 60.) * exp(-abs(l.x) * 6.) + exp(-abs(l.x) * 80.) * exp(-abs(l.y) * 10.) * .6;
  c += vec3(1., .98, .95) * (exp(-q * q / .0022) * 1.6 + .013 / (q + .03) + flare * .75) * pulse;
  float hole = smoothstep(.965, 1.0, r); return light(c * smoothstep(1.6, 1.3, r) * mix(exp(-q * q / .004), 1., hole));
}` };

export const HORIZON: FxScene = { extent: EXTENT, paint: `
vec4 paint(vec2 p){
  float r = length(p), a = atan(p.y, p.x); vec3 c = vec3(0); float k = sat((r - 1.03) / .5);
  float w = uT * 1.5 / pow(r, 2.4), sw = a + w; vec2 d = vec2(cos(sw), sin(sw));
  float g = fbm(vec3(d * 2.3, r * 7. - uT * .16)), fine = noise(vec3(d * 7., r * 30.)); float spiral = .5 + .5 * sin(a * 2. + w * 2.2 + log(r) * 17.);
  float dens = smoothstep(1.035, 1.09, r) * smoothstep(1.56, 1.13, r) * (.20 + 1.3 * pow(g, 1.6) * (.45 + .8 * spiral) + .28 * fine * g);
  float doppler = 1. + .62 * cos(a - 2.7);
  vec3 cold = turn(uAcc, .75) * .55, mid = uAcc, hot = mix(uAcc, vec3(1., .97, .9), .88);
  vec3 tint = mix(hot, mix(mid, cold, smoothstep(.35, 1., k)), smoothstep(.0, .5, k)); c = tint * dens * doppler * 1.7;
  float ph = exp(-pow((r - 1.022) / max(.008, .65 / uPx), 2.)); c += hot * ph * (.75 + .5 * doppler) + uAcc * exp(-abs(r - 1.03) * 22.) * .32;
  for (float i = 0.; i < 6.; i++) { float s = 3. + h1(i) * 2.5, f = fract(uT / s + h1(i + 4.)), R = mix(1.55, 1.04, f * f), b = h1(i + floor(uT / s + h1(i + 4.)) * 3.) * TAU - uT * .8 - f * f * 7.; vec2 v = p - vec2(cos(b), sin(b)) * R; float gg = max(.010, .55 / uPx); c += hot * exp(-dot(v, v) / (gg * gg)) * smoothstep(0., .2, f) * smoothstep(1., .85, f); }
  return light(c * smoothstep(.985, 1.01, r));
}` };
