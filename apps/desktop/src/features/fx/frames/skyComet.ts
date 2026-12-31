import type { FxScene } from "../engine";
import { FRAME } from "./ringFrames";
import { SKY } from "./skyGlsl";
import { comet } from "./skySims";

export const COMET: FxScene = { ...FRAME, sim: comet, paint: `${SKY}
float path(float a){ return 1.215 / (1. + .065 * cos(a - 3.9)); }
vec4 paint(vec2 p){
  float r = length(p); if (r > 1.6 || r < .45) return vec4(0);
  float a = atan(p.y, p.x), head = uData[0].x, burst = uData[0].y, flow = uData[0].w, back = mod(head - a, TAU), R = path(a);
  vec3 cool = kin(uAcc, 1.0), hot = mix(uAcc, vec3(1., .97, .9), .86), c = vec3(0);
  vec2 dir = vec2(cos(head), sin(head)), go = vec2(-dir.y, dir.x), h = dir * path(head), v = p - h; float d = length(v);
  float out_ = smoothstep(.99, 1.012, r), edge = smoothstep(1.6, 1.42, r);
  if (r > .985) {
    float drift = .010 * back + .0075 * back * back, wi = .045 + .012 * back, wo = .070 + .052 * back, e = r - R - drift, x = e / (e < 0. ? wi : wo);
    float body = exp(-pow(abs(x), 1.7)), y = x * (e < 0. ? .5 : 1.);
    float bend = back + e * 2.2, s = noise(vec2(bend * 2.6 - flow * 2.2, y * 4.2 + back * .35)), f = noise(vec2(bend * 7. - flow * 5., y * 11. + back));
    float dust = body * (.22 + 1.75 * pow(s, 1.7) + .85 * (f - .35) * smoothstep(20., 60., uPx)) * exp(-back * .30) * smoothstep(4.7, 1.9, back) * (1. + burst * .7);
    vec3 tint = mix(hot, rich(uAcc) * 1.25, smoothstep(.0, .75, back + abs(x) * .5)); tint = mix(tint, rich(cool) * 1.1, smoothstep(1.4, 4.2, back + x * .5));
    c += tint * max(dust, 0.) * 1.75;
    vec2 tail = normalize(-go + dir * .20), side = vec2(-tail.y, tail.x); float l = dot(v, tail), w = dot(v, side);
    if (l > 0.) { w += sin(l * 10. - uT * 7.) * .020 * l; float wd = .013 + .055 * l, rays = 0.;
      for (float i = -1.; i < 2.; i++) rays += exp(-pow((w - i * wd * (.75 + .25 * sin(l * 7. - uT * 5. + i * 2.))) / max(wd * .30, .7 / uPx), 2.));
      float knot = .55 + .9 * noise(vec2(l * 9. - uT * 6., 3.)); c += mix(cool, vec3(1), .32) * (rays * .60 + .5 * exp(-pow(w / (wd * 1.6), 2.))) * knot * exp(-l * 1.25) * smoothstep(0., .1, l); }
    for (int i = 1; i < 8; i++) { vec4 k = uData[i]; if (k.w < .01) continue; float b = arc(back - k.x), e2 = r - R - k.y; if (b < -.12 || b > .6 || abs(e2) > .12) continue;
      float g = max(k.z, .8 / uPx), dd = b * b * 1.4 + e2 * e2; c += k.w * (hot * exp(-dd / (g * g)) * 2.2 + mix(uAcc, hot, .4) * step(0., b) * exp(-b * 9.) * exp(-pow(e2 / (g * .8 + b * .05), 2.)) * .9); }
  }
  float u = dot(v, go), w = dot(v, dir), size = 1. + burst * .45, shell = (u + w * w * 5.5) / size - .110;
  float hood = exp(-pow(shell / .024, 2.)) * exp(-w * w * 110.);
  float an = atan(w, u), jets = pow(sat(.5 + .5 * cos(an * 3. - d * 26. + uT * 2.6)), 6.) * exp(-d * 17.);
  float core = exp(-d * d / (.0030 * size)), coma = exp(-pow(d / (.135 * size), 1.35));
  vec3 lamp = hot * (core * 5. + coma * .95 + jets * .7) + mix(uAcc, hot, .45) * hood * .9 + uAcc * .55 * size * exp(-d * 6.5);
  c += lamp * out_;
  float rim = smoothstep(.72, 1., r) * exp(-d * 3.1) * (1. - out_);
  vec4 o_ = shine((c * out_ * edge)); 
  vec4 shade = solid(vec3(0), .45 * smoothstep(.86, 1., r) * (1. - out_));
  return over(over(light(uAcc * rim * 1.5), o_), shade);
}` };
