import type { FxScene } from "../engine";
import { drift } from "../banners/bannerSims";

/** The profile song's cover behind reeded glass; the picture comes in as uTex. */
export const REEDED_COVER: FxScene = { extent: 1, sim: drift, fps: 30, paint: `
vec3 cover(vec2 q, float blur){ float A = max(uRes.x / uRes.y, 1.); vec2 uv = q / (2. * A) * .86 + .5 + vec2(.045 * sin(uT * .06), .10 * sin(uT * .045 + 1.) * smoothstep(1., 2.5, A)); vec3 c = vec3(0); for (float i = 0.; i < 8.; i++) { float a = i * 2.39996, r = sqrt((i + .5) / 8.) * blur; c += textureLod(uTex, clamp(uv + vec2(cos(a), sin(a)) * r, .004, .996), log2(float(textureSize(uTex, 0).x) * blur * .55 + 1.)).rgb; } return c / 8.; }
vec4 paint(vec2 p){
  float A = uRes.x / uRes.y, ribs = .165, x = p.x + uData[1].x * .03, id = floor(x / ribs), f = fract(x / ribs) * 2. - 1.; float n = f * .92, z = sqrt(max(0., 1. - n * n)); vec2 at = vec2((id + .5) * ribs + n * ribs * .5 - n * ribs * 1.9 * (1. - z * .35), p.y);
  vec3 c = vec3(cover(at + vec2(.012, 0), .020).r, cover(at, .020).g, cover(at - vec2(.012, 0), .020).b); vec3 wash = cover(p * .8, .17); c = mix(c, wash, .18 + .30 * pow(abs(n), 3.)); c = mix(vec3(lum(c)), c, 1.16);
  float left = smoothstep(-.35, -.80, n) * smoothstep(-1., -.86, n), right = smoothstep(.62, 1., n); float fall = .45 + .55 * smoothstep(-1.1, 1., p.y); c *= 1. - right * .44 - smoothstep(.93, 1., abs(f)) * .30; c += (wash * .55 + .16) * left * fall * .62; c += vec3(1.) * exp(-pow((n + .56) / .055, 2.)) * .085 * fall;
  float beam = exp(-pow((p.x + p.y * .5 - A * .8 * sin(uT * .07)) / .55, 2.)); c += (wash + .12) * beam * .13 * (.4 + .6 * z); c *= 1. - .22 * smoothstep(.4, 1.5, length(p / vec2(A, 1.))); return vec4(sat(c), 1.);
}` };
