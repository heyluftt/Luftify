import type { FxScene } from "../engine";
import { drift } from "../banners/bannerSims";
import { SCENERY } from "./shared";

export const CLOUD_SEA: FxScene = { extent: 1, maxScale: .8, sim: drift, paint: `${SCENERY}
float bank(vec2 g){ g += vec2(uT * .035, uT * .012); vec2 w = vec2(noise(g * .7 + 3.), noise(g * .7 + 11.)) - .5; g += w * .9; float a = .5, v = 0.; for (int i = 0; i < 5; i++) { float n = noise(g) * 2. - 1.; v += a * (i < 1 ? n * .5 + .5 : 1. - abs(n)); g = rot(.6) * g * 2.13 + 4.1; a *= .46; } return v; }
vec4 paint(vec2 p){
  vec2 q = frame(p, .02); q.x += uData[1].x * .03; float hor = .16; vec2 sun = vec2(-side * .30, .56); float r = length(q - sun);
  vec3 pink = mix(vec3(1., .56, .70), uAcc, .14), lilac = mix(vec3(.52, .42, .90), uAcc, .20), cream = vec3(1., .86, .72), blue = mix(vec3(.36, .50, .92), uAcc, .30);
  float up = sat((q.y - hor) / .95); vec3 c = mix(mix(cream, pink, smoothstep(0., .34, up)), mix(lilac, blue, smoothstep(.45, 1., up)), smoothstep(.16, .78, up)); c += vec3(1., .78, .50) * (exp(-r * 2.4) * .34 + exp(-r * 9.) * .30); c = mix(c, vec3(1.25, 1.14, .96), smoothstep(.115 + pw, .115 - pw, r));
  vec2 g = vec2(q.x * .8, 1.) / (max(q.y - hor, 0.) * 1.1 + .26) * vec2(1.1, 1.8) + uT * .010; float w0 = fbm(g * .8), thin = fbm(g * vec2(1., 1.7) + w0 * 1.3), t2 = fbm((g + vec2(sun.x - q.x, .5) * .12) * vec2(1., 1.7) + w0 * 1.3); c = mix(c, mix(lilac * 1.05, vec3(1.08, .90, .84), sat(.5 + (thin - t2) * 3.4)), smoothstep(.48, .76, thin) * .62 * smoothstep(.04, .30, up));
  vec3 dir = normalize(vec3(q.x * .72, (q.y - hor) * .72, 1.)), to = normalize(vec3(sun.x * .72, .34, .95)); float t = (dir.y < -.004 ? .10 / -dir.y : 24.), shake = h2(gl_FragCoord.xy) * .8; vec4 sum = vec4(0); t = min(t, 24.); t *= .92;
  if (dir.y < .10) for (float i = 0.; i < 34.; i++) { float step_ = .024 + t * .035; vec3 at = vec3(0., .78, 0.) + dir * (t + step_ * shake); if (t > 30. || sum.a > .985) break; float h = bank(at.xz * vec2(1.15, .95)) * .92, d = h - at.y; if (d > 0.) { float ahead = bank((at.xz + to.xz * .16) * vec2(1.15, .95)) * .92 - at.y - .055; float l = exp(-max(ahead, 0.) * 6.5), thick = sat(d * 7.); vec3 k = mix(lilac * .74, mix(vec3(1.12, .93, .87), pink, .22), l) * (.80 + .28 * sat(at.y * 1.4)); k += vec3(1., .72, .46) * l * (1. - thick) * .28; k = mix(k, mix(cream, pink, .55), 1. - exp(-t * .075)); float a = 1. - exp(-d * step_ * 60.); sum += vec4(k * a, a) * (1. - sum.a); } t += step_; }
  float far = smoothstep(.035, -.02, q.y - hor); c = mix(c, mix(cream, pink, .5), far * .8); c = c * (1. - sum.a) + sum.rgb;
  return vec4(sat(c * .98) + grain(p), 1.);
}` };

export const PAPER_HILLS: FxScene = { extent: 1, sim: drift, paint: `${SCENERY}
float edge(float x, float i){ float t = uT * .035; return .74 - i * .325 + .30 * sin(x * (.82 + .11 * i) + i * 2.1 + t * (1. + .22 * i)) * (.55 + .12 * i) + .10 * sin(x * 2.1 - i * 1.7 - t * 1.4); }
vec4 paint(vec2 p){
  vec2 q = frame(p, .05); q.x += uData[1].x * .02; vec3 low = mix(vec3(.022, .030, .048), uAcc * uAcc, .20), high = mix(uAcc, vec3(.05, .07, .12), .44); vec2 lamp = vec2(side * .62, 1.25); vec3 c = mix(low, high, .30 + .55 * exp(-length((q - lamp) * vec2(.55, .8)))); c *= .92;
  for (float i = 0.; i < 6.; i++) { float x = q.x + uData[1].x * .015 * i, h = edge(x, i), s = (edge(x + .01, i) - h) / .01, e = (h - q.y) / sqrt(1. + s * s); float shadow = exp(-max(-e, 0.) * 9.) * .36 + exp(-max(-e, 0.) * 38.) * .22; c *= 1. - shadow * smoothstep(.02, -.004, e); float a = cut(e); if (a <= 0.) continue; float lit = exp(-length((vec2(q.x, h) - lamp) * vec2(.52, .62))); vec3 k = mix(low, high, sat(.62 - i * .105 + lit * .75 - e * .42)); k += mix(uAcc, vec3(1.), .55) * (exp(-e * 95.) * .22 + exp(-e * 15.) * .055) * (.35 + lit * 1.5) * sat(.65 - s * .5); k *= 1. + (noise(q * 95.) - .5) * .035 + (noise(vec2(q.x * 26., q.y * 210.)) - .5) * .030; c = mix(c, k, a); }
  return vec4(sat(c) + grain(p) * .7, 1.);
}` };
