import type { FxScene } from "../engine";
import { FRAME, RING_KIT } from "./ringBase";
import { record } from "./ringSims";

export const RECORD: FxScene = { ...FRAME, sim: record, paint: `${RING_KIT}
float fan(float a, float at, float k){ return pow(abs(cos(a - at)), k); }
vec4 paint(vec2 p){
  float r = length(p), R = 1.50; if (r < .84 || r > 1.6) return vec4(0);
  vec2 d = p / r; float a = atan(p.y, p.x), spun = a - uData[0].x, wob = .07 * sin(spun) + .05 * sin(uT * .6), flash = uData[0].z, sun = dot(d, normalize(SUN.xy));
  float big = smoothstep(30., 80., uPx), k = (r - 1.13) / .335, song = noise(vec2(r * 23., 3.)), dust = noise(vec2(spun * 60., r * 9.));
  float gap = 0.; for (float i = 0.; i < 3.; i++) gap = max(gap, smoothstep(.019, .012, abs(r - 1.225 - i * .083 - .012 * h1(i + 2.))));
  float cut = sin(r * 172.) * mix(.35, 1., big), slope = cut * (1. - gap) * (.6 + .5 * song), at = a + wob + slope * .03;
  float wide_ = mix(22., 48., sat(k)); float f1 = fan(at, 2.15, wide_), f2 = fan(at, .72, wide_ * 2.2) * .7, f3 = fan(at, 2.95, wide_ * 3.5) * .5, fans = f1 + f2 + f3;
  float sheer = .5 + .5 * sin((at - 2.15) * 11.); vec3 tone = mix(vec3(1., .56, .22), vec3(1., .84, .42), sheer); tone = mix(tone, vec3(.98, .92, .55), f1 * .6);
  float soft = fan(at, 2.15, 3.) * .5 + fan(at, .72, 5.) * .3;
  vec3 c = vec3(.40, .215, .055) * (.72 + .30 * song) + vec3(.62, .37, .10) * slope * (.35 + .65 * sun * sun) * .55 + tone * (fans * .85 + soft * .55) * (.8 + .32 * slope + .16 * (dust - .5)) + vec3(1., .95, .80) * pow(fans, 2.2) * (.42 + .5 * flash);
  c *= mix(1., .42, gap); c += GOLD * gap * fans * .5 + tone * flash * .25;
  float bead = (r - 1.472) / .030; if (bead > -1.) { vec3 n = vec3(d * bead, sqrt(max(.03, 1. - bead * bead))); float s = studio(glance(n)); c = vec3(1., .70, .27) * (.22 + s * .95) + vec3(1., .94, .78) * pow(sat(s - .8), 1.4) * .6; c *= .72 + .28 * smoothstep(.2, .5, abs(fract(spun / TAU * 60.) - .5) * 2.); }
  c *= 1. - .6 * exp(-abs(r - 1.440) * 95.) - .7 * exp(-max(r - 1.118, 0.) * 42.) * step(1.118, r);
  if (r < 1.118) { float t = (r - 1.0) / .118, dash = fract(spun / TAU * 54.), word = step(.28, h1(floor(spun / TAU * 54.) + 3.)) * smoothstep(.12, .2, dash) * smoothstep(.82, .74, dash) * smoothstep(.17, .12, abs(t - .5));
    float lineR = smoothstep(1.4 / uPx, .4 / uPx, abs(r - 1.018)) + smoothstep(1.4 / uPx, .4 / uPx, abs(r - 1.094)); float s = .62 + .38 * sun + .35 * fan(a + wob, 2.15, 6.);
    vec3 paper = mix(uAcc, uAcc * uAcc, .45) * s * (.92 + .1 * noise(p * 60.)); vec3 foil = vec3(1., .78, .38) * (.5 + .9 * f1 + .5 * s);
    c = mix(paper, foil, sat(word * .9 * big + lineR * .85)); float lip = (r - 1.108) / .010; c += (vec3(1., .85, .5) * .55) * smoothstep(1., .2, abs(lip)) * (.3 + .7 * sat(-sun + .3)); }
  c *= 1. - .35 * exp(-(r - 1.) * 60.);
  vec4 disc_ = solid(film(c * 1.12), edge(r - R) * edge(1. - r));
  vec2 tip = vec2(cos(uData[0].w), sin(uData[0].w)) * 1.44; vec4 spark = light(vec3(1., .94, .78) * star(p - tip, .32) * flash) * smoothstep(1.6, 1.45, r);
  return over(spark, over(disc_, shed(r, 1., R, .65)));
}` };
