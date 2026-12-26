import type { FxScene } from "../engine";
import { drift } from "../banners/bannerSims";

// uParams: zweite farbe, energie
export const GLASS_BALL: FxScene = { extent: 1, sim: drift, paint: `
const float R = .52;
vec3 band(float k){ vec3 a = turn(uAcc, -.55), b = uAcc, c = uParams.xyz, d = turn(uParams.xyz, .55); return k < .33 ? mix(a, b, k * 3.) : k < .66 ? mix(b, c, (k - .33) * 3.) : mix(c, d, (k - .66) * 3.); }
float beam(vec2 p, vec2 a, vec2 b, float w){ vec2 d = b - a; float t = sat(dot(p - a, d) / dot(d, d)); return exp(-pow(length(p - a - d * t) / w, 2.)); }
vec4 paint(vec2 p){
  float r = length(p) / R, act = uParams.w, px = 1.1 / uPx, swing = .13 * sin(uT * .38) + uData[1].x * .16; vec2 rad = normalize(p + 1e-4);
  vec2 in_ = rot(-swing) * normalize(vec2(-.90, .46)), out_ = rot(-.16 - swing * 1.4) * normalize(vec2(.95, -.31)), side = vec2(-out_.y, out_.x), hitp = in_ * R;
  float fade = smoothstep(1.02, .60, length(p)); vec3 add = vec3(1., .985, .96) * beam(p, in_ * 1.6, hitp, max(.020, px)) * (1.1 + .5 * act) * fade + uAcc * beam(p, in_ * 1.6, hitp, .085) * .30 * fade;
  vec2 v = p - out_ * R * .42; float ang = atan(dot(v, side), dot(v, out_)), k = ang / .92 + .5; float fan = smoothstep(-.02, .12, k) * smoothstep(1.02, .88, k) * step(0., dot(v, out_)), streak = .78 + .34 * noise(vec2(k * 9., uT * .6));
  add += band(sat(k)) * fan * streak * (1.15 + .7 * act) * smoothstep(.99, .60, length(p)) * smoothstep(.95, 1., r);
  add += mix(uAcc, uParams.xyz, .5) * exp(-max(r - 1., 0.) * 4.5) * .22 * smoothstep(1., .7, length(p)) * (1. + act * 1.5);
  if (r > 1.03) return light(add);
  vec3 n = vec3(p / R, sqrt(max(0., 1. - r * r))); float fres = pow(1. - n.z, 3.); vec3 t = refract(vec3(0, 0, -1), n, .66); vec2 look = p / R + t.xy * 1.7;
  vec3 c = mix(vec3(.010, .013, .026), uAcc * uAcc * .16, .5); c += uAcc * .55 * smoothstep(.35, 1.5, dot(look, out_)) + uParams.xyz * .26 * smoothstep(.4, 1.4, dot(look, vec2(.25, 1.)));
  c += mix(uAcc, uParams.xyz, .5 + .5 * sin(uT * .3 + look.x)) * pow(noise(vec3(look * 1.25, uT * .13)), 2.6) * .55;
  // der strahl innen, erst weiß, dann aufgefächert
  float ax = dot(p, out_) / R, ay = dot(p, side) / R, open = mix(.030, .34, smoothstep(-.85, .75, ax)), kk = ay / (open * 1.7) + .5; float inside = exp(-pow(ay / open, 2.)) * smoothstep(-1., -.72, ax); vec3 pour = mix(vec3(1), band(sat(kk)) * 1.15, smoothstep(-.70, -.05, ax)); c += pour * inside * mix(1.15, .72, smoothstep(-.8, .5, ax)) * (1. + .6 * act) * sqrt(n.z);
  float cres = smoothstep(.66, .92, r) * smoothstep(1., .95, r) * pow(sat(dot(rad, out_)), 2.4); c += mix(band(sat(kk)), vec3(1), .30) * cres * 1.25;
  // spiegelungen: weicher bogen oben links, ein lichtpunkt
  float up = pow(sat(dot(rad, normalize(vec2(-.42, .90)))), 5.); c += vec3(1) * up * smoothstep(.58, .80, r) * smoothstep(.97, .84, r) * .62;
  vec2 g = rot(.44) * (p / R - vec2(-.34, .52)); c += vec3(1) * exp(-(g.x * g.x * 16. + g.y * g.y * 60.)) * .80; vec2 g2 = p / R - vec2(.36, -.60); c += band(.7) * exp(-dot(g2, g2) * 22.) * .28;
  c += band(sat(k)) * fan * smoothstep(.86, 1., r) * .55;
  c += mix(vec3(1), uAcc, .45) * fres * (.30 + .55 * sat(dot(rad, in_)) + .25 * smoothstep(-.2, .8, n.y)); c += mix(vec3(1), uAcc, .25) * smoothstep(.93, .985, r) * (.30 + .60 * sat(dot(rad, in_)));
  float a = 1. - smoothstep(1. - 1.5 / (uPx * R), 1. + .3 / (uPx * R), r); return over(solid(film(c * 1.12), a * .95), light(add * mix(1., 1.2, a)));
}` };
