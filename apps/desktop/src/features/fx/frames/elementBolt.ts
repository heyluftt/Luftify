import type { FxScene } from "../engine";
import { storm } from "./elementSims";
import { FRAME, TOOLS } from "./elementGlsl";

export const VOLT: FxScene = { ...FRAME, sim: storm, paint: `${TOOLS}
vec4 paint(vec2 p){
  float r = length(p); if (r < .62 || r > 1.6) return vec4(0);
  vec2 d = p / r; vec4 s = uData[28], at = uData[29]; vec3 hot = mix(uAcc, vec3(1), .88), c = vec3(0);
  float charge = s.z, thin = max(.0062, .5 / uPx), near = max(exp(-dot(d - at.xy, d - at.xy) * 2.6) * s.x, exp(-dot(d - at.zw, d - at.zw) * 4.) * s.y);
  if (r > .93) for (float i = 0.; i < 3.; i++) {
    float tick = floor(uT * (10. + i * 4.)) * 3.7 + i * 19., slow = noise(vec3(d * 1.6 + i * 5., uT * (.9 + i * .3) + i));
    float n = (noise(vec3(d * 4.2 + tick, i)) - .5) + (noise(vec3(d * 12. - tick, i)) - .5) * .6 + (noise(vec3(d * 30. + tick, i)) - .5) * .28;
    float wild = (.06 + .30 * smoothstep(.42, .80, slow)) * (.55 + .75 * charge) + near * .12, R = 1.03 + i * .010 + abs(n) * wild * 1.5 - .01, e = abs(r - R);
    float on = i < 1. ? 1. : smoothstep(.62 - .30 * charge, .74 - .22 * charge, slow + .12 * h1(tick));
    c += (hot * exp(-pow(e / (thin * (1.25 - i * .2)), 2.)) * 1.25 + uAcc * .0085 / (e + .012)) * on * (.65 + .45 * charge);
  }
  float mist = noise(vec3(d * 3., r * 3. - uT * 1.4)), skin = exp(-abs(r - 1.03) * 11.);
  c += uAcc * skin * (.20 + .45 * charge * mist + near * .8);
  float brush = noise(vec3(d * 19., floor(uT * 13.) * 1.7)), long_ = max(r - 1.02, 0.) / (.035 + .16 * charge * charge * mist + near * .12);
  c += mix(uAcc, hot, .35) * smoothstep(.52, .9, brush) * exp(-long_ * 1.6) * step(1.02, r) * (.35 + 1.1 * charge);
  // blitze: gezackt durch verbogenen raum
  if (s.x + s.y > .01) {
    float z = floor(uT * 22.); vec2 q = p + (vec2(noise(p * 17. + z), noise(p * 17. + 40. - z)) - .5) * .055;
    for (int g = 0; g < 2; g++) { float level = g < 1 ? s.x : s.y; if (level < .01) continue; float core = 0., glow = 0.;
      for (int j = 0; j < 14; j++) { vec2 k = seg(q, uData[g * 14 + j]); float dist = sqrt(k.x), arm = j < 7 ? 1. : .62, w = thin * (j < 7 ? 2.3 - .17 * float(j) : 1.05);
        core = max(core, exp(-pow(dist / w, 2.)) * arm); glow = max(glow, arm / (1. + dist * dist * 900.) ); }
      c += hot * core * min(1.6, level * 2.6) + uAcc * glow * level * 1.05; }
  }
  c += uAcc * near * .42 * exp(-abs(r - 1.) * (r < 1. ? 4.5 : 3.6));
  float edge = smoothstep(1.6, 1.40, r); c *= r < 1. ? smoothstep(.965, 1.0, r) + near * .7 : 1.;
  if (uDark > .5) return light(film(c * .95) * 1.08 * edge);
  float m = max(c.r, max(c.g, c.b)); return solid(mix(uAcc * .82, vec3(1), smoothstep(.95, 1.5, lum(c))), smoothstep(.03, .85, m) * edge);
}` };
