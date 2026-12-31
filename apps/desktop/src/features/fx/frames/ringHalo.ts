import type { FxScene } from "../engine";
import { FRAME, RING_KIT } from "./ringBase";
import { halo } from "./ringSims";

export const HALO: FxScene = { ...FRAME, sim: halo, paint: `${RING_KIT}
vec4 paint(vec2 p){
  float r = length(p); if (r < .72 || r > 1.6) return vec4(0);
  float a = atan(p.y, p.x); vec3 pure = rich(uAcc), c = pure * .42 * exp(-max(r - 1., 0.) * 6.), left = kin(pure, 1.25), right = pure.b < min(pure.r, pure.g) + .05 ? kin(pure, .6) : turn(pure, dot(abs(turn(pure, 1.05) - left), vec3(1)) < .4 ? -1.05 : 1.05); vec2 v = p - uData[0].xy; float pull = uData[0].z * exp(-dot(v, v) * 5.), beat = uData[1].x;
  for (float i = 0.; i < 4.; i++) {
    float turn_ = uT * (.13 + .04 * i) * (mod(i, 2.) < 1. ? 1. : -1.); float w = a - turn_, u = uT * .31 + i * 2.6;
    float n = .5 + .17 * sin(w * 2. + u) + .14 * sin(w * 3. - u * 1.3 + i) + .10 * sin(w - u * .7 + i * 4.), m = .5 + .19 * sin(w * 3. + u * 1.4 + i * 5.) + .15 * sin(w * 2. - u * 1.1 + i) + .09 * sin(w * 7. + u * 2.1);
    float R = .985 + .035 * i + (i < 1. ? .02 : .27) * smoothstep(.3, .85, n) + pull * .12 + beat * .03, e = r - R, reach = .07 + .17 * m + .05 * beat;
    float sheet = e > 0. ? exp(-e / reach) : exp(e / (.020 + .05 * m)); sheet *= .30 + .95 * m;
    float seam = exp(-pow(e / (.016 + .02 * m), 2.)) * smoothstep(.35, .75, m);
    vec3 hue = i < 1. ? pure : i < 2. ? left : i < 3. ? right : pure;
    c = 1. - (1. - c) * (1. - sat(hue * sheet * .78 + mix(hue, vec3(1), .5) * seam * .42));
  }
  float wave = uData[1].y, front = r - 1. - wave * .55; c += mix(pure, vec3(1), .15) * exp(-pow(front / (.03 + wave * .09), 2.)) * pow(1. - wave, 1.6) * .8;
  c *= 1. + beat * .22; 
  float on = r < 1. ? exp((r - 1.) * 11.) * .62 : 1.; vec4 o_ = light(c * on * smoothstep(1.6, 1.22, r));
  if (uDark < .5) { float m = max(c.r, max(c.g, c.b)), full = max(pure.r, max(pure.g, pure.b)), k = sat(pow(m / full, 2.) * 1.05) * on * smoothstep(1.6, 1.22, r);
    vec3 hue = c / max(m, .01) * min(1., full * 1.12); o_ = solid(mix(hue, vec3(1), .10 + .3 * smoothstep(.8, 1., min(c.r, min(c.g, c.b)))), k); }
  return o_;
}` };
