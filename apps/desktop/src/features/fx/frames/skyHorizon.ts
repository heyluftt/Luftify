import type { FxScene } from "../engine";
import { FRAME } from "./ringFrames";
import { SKY } from "./skyGlsl";
import { horizon } from "./skySims";

export const HORIZON: FxScene = { ...FRAME, sim: horizon, paint: `${SKY}
const float IN = 1.06, WIDE = .54;
float gas(float az, float rad, float t){
  float s = 0.; for (float j = 0.; j < 2.; j++) { float f = fract(t / 7. + j * .5), k = (az + rad * 5. - t * .55 - (f - .3) * 7. * (1.35 / (rad * rad) - .62)) / TAU, y = rad * 11. + j * 41. + floor(t / 7. + j * .5) * 7.;
    float n = pn(vec2(k * 5., y), 5.) * .5 + pn(vec2(k * 13., y * 2.3), 13.) * .32 + pn(vec2(k * 29., y * 4.7), 29.) * .22; s += n * (1. - abs(2. * f - 1.)); }
  return s; }
vec4 paint(vec2 p){
  float r = length(p); if (r > 1.6 || r < .4) return vec4(0);
  vec4 cam = uData[0], fall = uData[1]; vec2 q = rot(cam.x) * p, n = q / r, s; bool top = n.y > 0.;
  // hinten wird das licht über den rand gehoben
  s = vec2(q.x, q.y / (top ? .55 : cam.z)); float lift = smoothstep(0., .9, n.y);
  float rad = top ? IN + (r - mix(IN, 1.045, lift)) * WIDE / mix(WIDE, cam.y, lift) : length(s), az = atan(s.y, s.x), foot = min(fwidth(rad), .2), out_ = smoothstep(.992, 1.008, r), see = top ? out_ : 1.;
  float dop = 1. - .72 * s.x / rad; dop *= dop;
  vec3 cool = kin(uAcc, .85), hot = vec3(1., .98, .94), c = vec3(0); float cover = 0.;
  if (see > 0. && rad > .98 && rad < 1.62) {
    float g = gas(az, rad, uData[2].x);
    float arm = .5 + .5 * sin(2. * az + rad * 10. - uData[2].x * 1.3); arm *= arm;
    float inner = smoothstep(IN - .02 - foot, IN + .035 + foot, rad), outer = smoothstep(1.30 + .30 * arm, 1.14 + .14 * arm, rad + (g - .5) * .26), lanes = .55 + .75 * smoothstep(.25, .7, n1(rad * 38. + g * 2.)), body = inner * outer, dens = body * (.62 + .95 * arm) * (.22 + 2.3 * pow(sat(g * 1.5 - .25), 2.)) * lanes;
    float heat = sat((1.46 - rad) / .40), b = dens * (.42 + 1.35 * heat * heat) * (.26 + .40 * dop) * (1. + fall.w * .8);
    vec3 tint = mix(rich(cool) * .8, rich(uAcc) * 1.1, smoothstep(.12, .62, heat * (.6 + .4 * dop))); tint = mix(tint, hot, smoothstep(.7, 2.5, b) * .9);
    float k = (az + rad * 9. - uT * 1.5) / TAU, thread = pow(1. - abs(2. * pn(vec2(k * 7., 3.), 7.) - 1.), 9.) * smoothstep(1.0, 1.05, rad) * (1. - inner);
    c = tint * b * 1.5 + mix(uAcc, hot, .5) * thread * (.5 + .7 * dop) * out_;
    if (fall.w > .01) { float curl = arc(az - fall.x - (1.6 - rad) * 6.5), w = mix(.11, .030, sat((1.5 - rad) / .4)), on = smoothstep(fall.y - .015, fall.y + .015, rad) * smoothstep(fall.z + .05, fall.z - .02, rad);
      c += hot * exp(-pow(curl * rad / max(w, 7. / uPx), 2.)) * on * fall.w * (1.3 + 4. * exp(-pow((rad - fall.y) / .045, 2.))) + uAcc * exp(-pow(curl * rad / (w * 4.), 2.)) * on * fall.w * 1.3; }
    cover = body * body * see * (uDark < .5 ? .55 : .8);
  }
  float side = 1. - .6 * n.x, ph = exp(-pow((r - 1.022) / max(.0085, .7 / uPx), 2.));
  vec3 ring = mix(uAcc, hot, .8) * ph * (.35 + .75 * side) * mix(1., .12, smoothstep(.1, -.6, n.y)) * (1. + fall.w * .7) + uAcc * exp(-max(r - 1.02, 0.) * 13.) * .30 * side * out_;
  // was unter der scheibe vorschaut, ist schon verschluckt
  float lost = top ? 0. : smoothstep(IN - .06, IN + .02, rad);
  vec4 hole = solid(vec3(0), max(.88 * smoothstep(.80, .985, r), lost) * (1. - out_));
  vec4 disc_ = shine((c * see * smoothstep(1.6, 1.5, r))); disc_.a = max(disc_.a, cover);
  return over(disc_, over(shine((ring * smoothstep(.985, 1.005, r))), hole));
}` };
