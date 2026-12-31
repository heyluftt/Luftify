import type { FxScene } from "../engine";
import { FRAME, TOOLS } from "./elementGlsl";
import { blaze } from "./elementSims";

export const EMBER: FxScene = { ...FRAME, sim: blaze, paint: `${TOOLS}
// form außen, m zieht heiße zungen hinein
float flame(vec2 p, float e, float speed, float at, float rise, out float m){
  vec2 q = vec2(p.x * 3.1, p.y * 1.9 - uT * speed) + at; float w = fbm(q + vec2(0., uT * .2)), n = fbm(q * 1.35 + vec2(w * 1.7 - .8, w * .9));
  m = rough(vec2(q.x * 1.7 + (w - .5) * 2.2, q.y * .8 - uT * rise));
  return 1. - e + (n - .5) * 2.2 * smoothstep(-.1, .55, e) - smoothstep(1.40, 1.62, length(p)) * .8; }
vec4 paint(vec2 p){
  float r = length(p); if (r < .70 || max(abs(p.x), abs(p.y)) > 1.6) return vec4(0);
  vec4 s = uData[16]; float up = p.y / max(r, .01), high = smoothstep(-.8, .95, up);
  vec2 v = p - s.zw; float gust = s.y * exp(-dot(v, v) * 3.2);
  vec2 w = p; w.x -= s.x * max(r - .95, 0.) * 1.3;
  vec3 deep = turn(uAcc * uAcc, -.32) * .82, mid = uAcc * 1.12, hot = mix(uAcc, vec3(1., .97, .88), .84);
  if (uDark < .5) { hot = mix(hot, uAcc, .18); deep = mix(deep, uAcc * .85, .6); }
  float tall = mix(.13, .50, high) * (1. + .30 * gust); vec4 c = vec4(0);
  if (r > .97) { float in_ = smoothstep(.98, 1.01, r), e = (r - 1.01) / tall, m, v;
    if (e < 2.) { v = flame(w * .86, e * .80, 1.25, 7. + uSeed, .3, m); c = solid(mix(deep * .75, deep, m), smoothstep(.10, .75, v) * in_ * .8);
      v = flame(w, e, 1.75, uSeed, .7, m); float heat = v * .62 + (m - .5) * 1.25;
      vec3 k = mix(deep, mid, smoothstep(-.05, .34, heat)); k = mix(k, mix(mid, hot, .55), smoothstep(.38, .72, heat)); k = mix(k, hot, smoothstep(.70, 1.05, heat));
      c = over(solid(k, smoothstep(.12, .42, v) * in_), c); } }
  // züngelt vorne übers bild
  float lick = tall * .16 + .015, i = (1.012 - r) / lick;
  if (r < 1.012 && i < 1.5) { float n = rough3(vec2(w.x * 6., w.y * 3.8 - uT * 2.3) + 80.), f = .8 - i + (n - .5) * 2.4 * smoothstep(0., .5, i);
    c = over(solid(mix(mid, hot, smoothstep(.35, .95, f)), smoothstep(.12, .62, f) * .9), c); }
  float coal = noise(vec3(p * 9., uT * .5)); 
  c = over(c, light(mix(deep, mid, coal) * (exp(-abs(r - 1.) * (r < 1. ? 9. : 7.)) * (.45 + .35 * gust))));
  vec3 k = vec3(0); float fine = max(.0105, .62 / uPx);
  for (int j = 0; j < 12; j++) { vec4 q = uData[j]; float life = uData[12 + j / 4][j % 4]; if (life <= 0.) continue;
    float d = seg(p, vec4(q.xy, q.xy - q.zw * .045)).x, b = fine * (.55 + .6 * life);
    k += (hot * exp(-d / (b * b)) * 1.3 + mid * .28 * exp(-d / (b * b * 14.))) * min(1., life * 2.2); }
  return over(light(k), c) * smoothstep(1.6, 1.47, max(abs(p.x), abs(p.y)));
}` };
