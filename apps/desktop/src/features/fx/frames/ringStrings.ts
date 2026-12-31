import type { FxScene } from "../engine";
import { FRAME, RING_KIT } from "./ringBase";
import { strings } from "./ringMusic";

// gespannte saiten sind gerade, darum sechs seiten
export const STRINGS: FxScene = { ...FRAME, sim: strings, paint: `${RING_KIT}
const float NEAR = 1.10, STEP = .103, S6 = PI / 3.;
vec3 tone(int s){ return s == 0 ? rich(uAcc) : s == 1 ? vec3(1., .74, .36) : mix(vec3(.88, .92, 1.), uAcc, .15); }
void wires(vec2 l, vec2 out_, int side, float k, inout vec4 c){
  vec2 along = vec2(-out_.y, out_.x);
  for (int s = 0; s < 3; s++) {
    vec4 q = uData[side * 3 + s]; float f = float(s), A = NEAR + f * STEP, x = l.y / (A * .5774), arch = cos(x * PI * .5), two = sin(x * PI);
    float e = l.x - A - q.x * arch - q.z * two, w = wide(.035 - f * .005, 1.25), t = e / w, amp = q.y * arch + abs(q.w) * abs(two), loud = min(1., q.y * 20.); vec3 hue = tone(s), aura = s == 2 ? rich(uAcc) : hue;
    float far = (l.x - A) / max(amp + w * .8, 1e-3);
    c = over(light(mix(hue, aura, .5) * smoothstep(1.05, .8, abs(far)) * (.34 + .62 * far * far) * smoothstep(.004, .02, amp)), c);
    c = over(light(aura * exp(-max(abs(e) - w, 0.) * 19.) * loud * arch), c);
    if (abs(t) > 1.4) continue;
    float wound = s < 2 ? sin(l.y * (s == 0 ? 190. : 270.) + t * 1.4) * smoothstep(40., 90., uPx) : 0.;
    vec3 n = normalize(vec3(out_ * t * .95 + along * wound * .5, sqrt(max(.05, 1. - t * t)))); float g = studio(glance(n)), glide = pow(sat(cos(l.y * 2.6 - uT * .8 - f * 1.3 - k)), 30.);
    vec3 c2 = hue * (.40 + g * .75 + .20 * wound) + mix(hue, vec3(1), .7) * (glide * .7 + loud * .55) * (1. - abs(t) * .7);
    c = over(solid(film(c2 * (1. - .5 * smoothstep(.45, 1., abs(t)))), smoothstep(1. + .5 / (w * uPx), 1. - .6 / (w * uPx), abs(t))), c);
  } }
vec4 paint(vec2 p){
  float r = length(p); if (r < .84 || r > 1.6) return vec4(0);
  float a = atan(p.y, p.x), k = floor(a / S6 + .5), way = k * S6; vec2 l = rot(way) * p, out_ = vec2(cos(way), sin(way)); vec4 c = vec4(0);
  wires(l, out_, int(mod(k, 6.)), k, c);
  float vk = floor(a / S6), vw = (vk + .5) * S6; vec2 b = rot(vw) * p, bo = vec2(cos(vw), sin(vw)), ba = vec2(-bo.y, bo.x);
  float thick = mix(.050, .098, sat((b.x - 1.) / .5)); vec2 box = abs(vec2(b.x - 1.27, b.y)) - vec2(.300, thick) + .05; float d = length(max(box, 0.)) + min(max(box.x, box.y), 0.) - .05;
  c.rgb *= 1. - .7 * exp(-max(d, 0.) / .030);
  if (d < .02) {
    float bevel = smoothstep(-.030, -.004, d); vec3 n = normalize(vec3(ba * sign(b.y) * bevel * step(abs(box.x) - .05, box.y + .2) + ba * b.y * 2.2 + bo * (b.x - 1.27) * .8, .9)); float g = studio(glance(n));
    vec3 lac = rich(uAcc) * rich(uAcc) * .16 + vec3(.012) + (rich(uAcc) * .5 + .12) * pow(g, 1.4) * .34; lac += mix(uAcc, vec3(1), .3) * exp(-pow((d + .012) / max(.0055, .5 / uPx), 2.)) * (.35 + .6 * g);
    vec4 plate = solid(film(lac), edge(d));
    for (int s = 0; s < 3; s++) { vec2 v = (b - vec2((NEAR + float(s) * STEP) * 1.1547, 0.)) / (.040 - .003 * float(s)); float q = length(v); plate.rgb *= 1. - .6 * exp(-max(length(v - vec2(rot(vw) * vec2(.35, -.4))) - 1., 0.) * 4.) * plate.a;
      if (q > 1.3) continue; vec2 spun = rot(uData[18 + int(mod(vk, 6.)) / 4][int(mod(vk, 6.)) % 4] + float(s)) * v;
      vec3 m = normalize(vec3((bo * v.x + ba * v.y) * smoothstep(.4, 1., q) * 1.2, .75)); float h = studio(glance(m)), slit = smoothstep(.20, .10, abs(spun.x)) * step(q, .72) * smoothstep(50., 80., uPx);
      plate = over(solid(film(mix(tone(s), vec3(1), .2) * (.32 + h * .95) * (1. - slit * .8)), edge((q - 1.) * .04)), plate); }
    c = over(plate, c); }
  float y = (r - 1.028) / .030; if (abs(y) < 1.1) { vec3 n = vec3(p / r * clamp(y, -1., 1.), sqrt(max(.03, 1. - y * y))); c.rgb *= .6; c = over(solid(metal(n, mix(rich(uAcc), vec3(1), .15), .2 * sin(uT * .4)), edge(1. - r) * edge(r - 1.058)), c); }
  return over(c, shed(r, 1., 1.06, .6));
}` };
