import type { FxScene } from "../engine";
import { FRAME } from "./ringFrames";
import { SKY } from "./skyGlsl";
import { eclipse } from "./skySims";

export const ECLIPSE: FxScene = { ...FRAME, sim: eclipse, paint: `${SKY}
const float LIMB = 1.03;
float ridge(float x){ return 1. - abs(2. * x - 1.); }
vec4 paint(vec2 p){
  float r = length(p); if (r > 1.6 || r < .6) return vec4(0);
  float a = atan(p.y, p.x), e = max(r - LIMB, 0.), px = max(.006, .7 / uPx); vec3 pearl = mix(vec3(1., .97, .93), uAcc, uDark < .5 ? .75 : .10), c = vec3(0);
  vec4 now = uData[0]; float away = arc(a - now.x);
  if (r > LIMB - .02) {
    float fan = a + .5 * e * sin(a * 4. + uSeed + uT * .05), k = fan / TAU, reach = 0., t = uT * .05;
    for (int i = 1; i < 8; i++) { vec4 s = uData[i]; float w = mix(s.z, s.z * .16, sat(e / (s.y * .75))); reach = max(reach, s.w * exp(-pow(arc(fan - s.x) / w, 2.)) * smoothstep(s.y * 1.25, 0., e)); }
    float wisp = ridge(pn(vec2(k * 46., t * 6.), 46.)), hair = ridge(pn(vec2(k * 118., t * 9. + e * .8), 118.)), fine = smoothstep(18., 60., uPx);
    float ray = pow(wisp, 4.) * .95 + pow(hair, 4.) * 1.35 * fine + .07;
    float tight = exp(-e / .034), mid = exp(-e / .115);
    float lum_ = tight * 1.1 + mid * (.05 + .55 * ray) + reach * (.03 + 1.45 * ray);
    c = mix(pearl, rich(uAcc) * 1.25, smoothstep(.03, .36, e)) * lum_;
    lum_ *= 1. - .3 * now.w; c *= 1. - .3 * now.w; c = mix(c, kin(uAcc, .7) * lum_, .55 * smoothstep(.22, .5, e));
    vec3 fire = mix(vec3(1., .10, .12), kin(uAcc, .9), .30);
    c += fire * exp(-pow((r - LIMB - .006) / .011, 2.)) * smoothstep(.45, .7, pn(vec2(a / TAU * 34., uT * .25), 34.)) * 1.8;
    for (int i = 8; i < 12; i++) { vec4 s = uData[i]; float x = arc(a - s.x) * LIMB, h = r - LIMB + .008; if (abs(x) > .2 || h > .24 || s.z < .01) continue;
      vec2 q = vec2(x + h * s.w, h * .82); float d = length(q), along = atan(q.y, q.x), knots = .5 + .9 * noise(vec2(along * 5. - uT * 1.6, d * 60. + float(i)));
      float loop_ = exp(-pow((d - s.y) / max(.0135, 1.1 / uPx), 2.)) + .75 * smoothstep(s.y * 1.1, s.y * .2, d);
      c = mix(c, (fire * 1.7 + vec3(.05)) * (.6 + .6 * knots), sat(loop_ * knots * 1.15) * s.z * .7); }
    float valley = pn(vec2(a / TAU * 130., floor(now.x * 9.)), 130.), sun = exp(-pow(away / now.y, 2.)) * smoothstep(1. - now.z * 1.1, 1.15 - now.z, valley + exp(-pow(away / .05, 2.)) * now.z);
    c += vec3(1., .98, .94) * sun * exp(-pow((r - LIMB - .003) / (px * 1.4 + now.z * .010), 2.)) * 3. * smoothstep(0., .1, now.z);
  }
  vec2 v = p - vec2(cos(now.x), sin(now.x)) * (LIMB + .012); float d = length(v), f = now.w; vec4 gem = vec4(0);
  if (f > .01 && d < .75) { float s = 0.; for (float i = 0.; i < 3.; i++) { vec2 l = rot(now.x * .5 + i * 1.047 + .35) * v; float len = i < 1. ? 3.1 : 6.5; s += exp(-abs(l.y) / max(.0085, .75 / uPx) - abs(l.x) * len) * (i < 1. ? 1.4 : .75); }
    float g = exp(-d * d / (.0095 * (.3 + f))) * 2.4 + .042 / (d + .035) * smoothstep(.75, .1, d) + s;
    gem = shine((mix(vec3(1., .98, .95), uAcc, smoothstep(.06, .45, d) * .8) * g * f * smoothstep(1.6, 1.35, r))); }
  float moon = 1. - smoothstep(LIMB - .6 / uPx - .003, LIMB + .6 / uPx, r);
  vec4 disc_ = solid(uAcc * .015, moon * (.97 * smoothstep(.90, .985, r) + .5 * smoothstep(.62, .95, r) * (1. - smoothstep(.90, .985, r))));
  return over(gem, over(disc_, shine((c * smoothstep(1.6, 1.36, r)))));
}` };
