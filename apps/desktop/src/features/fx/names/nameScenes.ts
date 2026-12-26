import type { FxScene } from "../engine";
import { drift } from "../banners/bannerSims";

// uParams: geviert, danach die zweite farbe; uSeed 1 = eigene farben
const HEAD = `
vec3 T(vec2 p){ return texture(uTex, p / vec2(uRes.x / uRes.y, 1.) * .5 + .5).rgb; }
float em(){ return uParams.x; }
// 0 bei listengröße, 1 bei großen namen
float big(){ return smoothstep(17., 34., em() * uPx); }
float hgt(vec2 p){ vec3 t = T(p); return t.r * .35 + t.g * .65; }
vec3 bevel(vec2 p, float k){ float e = max(em() * .035, 1. / uPx); vec2 g = vec2(hgt(p + vec2(e, 0)) - hgt(p - vec2(e, 0)), hgt(p + vec2(0, e)) - hgt(p - vec2(0, e))); return normalize(vec3(-g * k * mix(.35, 1., big()), 1.)); }
vec3 ramp(vec2 p){ return mix(uAcc, uParams.yzw, smoothstep(-.8, .8, p.x / (uRes.x / uRes.y))); }
vec3 ink(vec3 c, float k){ return uDark > .5 ? c : c * k; }
float row(vec2 p){ return p.y / em(); }
float every(float s, float len){ return fract(uT / s) * s / len; }
`;
const scene = (paint: string): FxScene => ({ extent: 1, sim: drift, paint: HEAD + paint });

const SHINE = scene(`
vec4 paint(vec2 p){ vec3 t = T(p); float A = uRes.x / uRes.y; vec3 n = bevel(p, 1.5); vec3 c = ink(ramp(p), .62);
  float s = (p.x + p.y * .45) / A, at = mix(-1.5, 1.5, smoothstep(0., 1., every(3.6, 1.5))); float band = exp(-pow((s - at) * A / (em() * .55), 2.)), wideb = exp(-pow((s - at) * A / (em() * 1.7), 2.));
  c = mix(c, vec3(1), band * .92) + c * wideb * .35 + sat(n.x * -.5 + n.y * .7) * .16; vec4 glow = light(ramp(p) * t.b * band * .8); return over(solid(sat(c), t.r), glow); }`);

const GLOW = scene(`
vec4 paint(vec2 p){ vec3 t = T(p); vec3 hue = ramp(p); float breath = .72 + .28 * sin(uT * 1.5) + .12 * sin(uT * 4.1 + p.x * 3.); vec3 c = uDark > .5 ? mix(hue, vec3(1), .72) : hue * .62;
  return over(solid(c, t.r), light(hue * (t.b * 1.15 + t.g * .35) * breath)); }`);

const PEARL = scene(`
vec4 paint(vec2 p){ vec3 t = T(p), n = bevel(p, 2.2); float a = p.x / em() * .55 + p.y / em() * .5 - uT * .55 + n.x * .7 + n.y * .5 + uData[1].x * 2. + noise(p / em() * .7 + uT * .15) * 1.8;
  vec3 c = .60 + .36 * cos(a + vec3(0., 2.1, 4.2)); c = mix(c, vec3(1), .16 + .55 * pow(sat(dot(n, normalize(vec3(-.35, .55, .75)))), 12.)); c *= .82 + .28 * smoothstep(-.4, .4, row(p)); return over(solid(ink(sat(c), .58), t.r), light(c * t.b * .22)); }`);

const FIRE = scene(`
vec4 paint(vec2 p){ vec3 t = T(p); vec2 q = p / em(); float w = fbm(q * 2.2 - vec2(0., uT * 1.7)); vec2 bend = vec2((fbm(q * 2.6 + vec2(7., -uT * 2.1)) - .5) * .42, -.10) * em(); float heat = 0.;
  for (float i = 1.; i < 6.; i++) heat += T(p + bend * i * .5 - vec2(0., i * .034 * em())).g * (1. - i * .15); heat *= .52 * (.35 + 1.35 * w); vec3 red = vec3(.92, .16, .03), org = vec3(1., .50, .10), yel = vec3(1., .88, .52);
  vec3 f = mix(red, org, smoothstep(.12, .5, heat)); f = mix(f, yel, smoothstep(.5, 1.1, heat)); f *= 1. - .62 * smoothstep(.12, .60, t.g); vec4 flame = solid(f, smoothstep(.10, .62, heat) * mix(.72, .85, big()));
  float hot = smoothstep(-.45, .55, row(p) + (w - .5) * 1.2); vec3 c = mix(vec3(1., .98, .90), vec3(1., .80, .40), hot * mix(.55, 1., big())); if (uDark < .5) c = mix(vec3(.55, .10, .02), vec3(.80, .25, .03), hot);
  vec4 sp = vec4(0); for (float i = 0.; i < 7.; i++) { float k = uT * (.5 + .4 * h1(i)) + h1(i + 4.), id = floor(k) + i * 9., l = fract(k); vec2 at = vec2((h1(id) * 2. - 1.) * (uRes.x / uRes.y - em()) + sin(l * 6. + id) * .12 * em(), mix(-.1, 1.0, l) * em()); float g = max(em() * .035 * (1. - l), .6 / uPx); sp += light(org * 1.3 * exp(-dot(p - at, p - at) / (g * g)) * (1. - l)); }
  return over(solid(c, t.r), over(sp, flame)); }`);

const ICE = scene(`
vec4 paint(vec2 p){ vec3 t = T(p); vec2 q = p / em(); float crack = abs(noise(q * 3.1 + 4.) - .5) + .5 * abs(noise(q * 7.3) - .5); vec3 n = bevel(p, 3.2); n = normalize(n + vec3((h22(floor(q * 5. + noise(q * 4.) * 2.)) - .5) * .55 * big(), 0.));
  float s = studio(spin(mirror(n), uT * .16 + uData[1].x)); vec3 deep = vec3(.10, .36, .62), mid = vec3(.46, .78, .96); vec3 c = mix(deep, mid, mix(.72, .30, big()) + .45 * smoothstep(-.4, .45, q.y)) + vec3(.75, .92, 1.) * s * .42; c += vec3(1) * smoothstep(.09, .02, crack) * .42 * big();
  float frost = smoothstep(.10, .34, q.y + (noise(q * 9.) - .5) * .25); c = mix(c, vec3(.96, .99, 1.), frost * .78); if (uDark < .5) c = mix(c * .52, deep, .25);
  vec2 g = q * 2.6, id = floor(g); float d = length(fract(g) - .5 - (h22(id) - .5) * .5) / 2.6, tw = pow(sat(sin(uT * 1.4 + h2(id) * 30.)), 14.); c += tw * exp(-d * d * 900.) * 1.5; return over(solid(sat(c), t.r), light(mid * (t.b * .55 + t.g * .12) + vec3(1) * tw * t.b * exp(-d * d * 1500.))); }`);

const GLITCH = scene(`
vec4 paint(vec2 p){ float k = uT * .42, id = floor(k), f = fract(k); float on = step(.80, f) * step(.18, h1(floor(uT * 17.))) ; float tick = floor(uT * 15.), band = floor((p.y / em() + 3.) * mix(3., 9., h1(tick))); float cut = on * step(.5, h2(vec2(band, tick))) * (h2(vec2(band + 3., tick)) - .5) * .85 * em();
  float sp = em() * (.030 + on * .11 * h1(tick + 5.)); vec2 q = p + vec2(cut, 0.); float a = T(q - vec2(sp, 0.)).r, b = T(q).r, c = T(q + vec2(sp, -sp * .3)).r; vec3 body = uSeed > .5 ? ink(ramp(p), .62) : (uDark > .5 ? vec3(.95) : vec3(.12));
  vec3 A1 = vec3(.10, .88, 1.), B1 = vec3(1., .16, .42); vec4 back = over(solid(A1, a * .85), solid(B1, c * .85)); float scan = 1. - .16 * step(.5, fract(gl_FragCoord.y / max(2., uPx * em() * .10))) * (.4 + on); vec4 r = over(solid(body * scan, b), back);
  float block = on * step(.93, h2(floor(p / em() * vec2(2.2, 9.)) + tick)) * T(q).b * 1.6; return over(solid(mix(A1, B1, step(.5, h1(tick))), block * .9), r); }`);

const metalName = (tint: string, dark: string, edge: string) => scene(`
vec4 paint(vec2 p){ vec3 t = T(p); vec2 q = p / em(); vec3 n = bevel(p, 2.8); n = normalize(n + vec3(0., q.y * .55, 0.)); vec3 r = spin(mirror(n), .35 * sin(uT * .5) + uData[1].x * .8); float s = studio(r); float band = smoothstep(.02, -.06, r.y - .10 + .10 * sin(q.x * 1.3 + uT * .7));
  vec3 tint = ${tint}; vec3 c = tint * (s * mix(.42, .72, big()) + mix(1.0, .74, big())); c = mix(c, tint * ${dark}, band * mix(.18, .62, big())); c += vec3(1) * pow(sat(s - .9), 1.4) * .5; float sw = exp(-pow((q.x + q.y * .4 - mix(-1.2, 1.2, every(4.4, 1.6)) * uRes.x / uRes.y / em()) / .38, 2.)); c += sw * vec3(1., .97, .9) * .75;
  if (uDark < .5) c *= .60; float back = T(p + vec2(0., .055 * em())).r; return over(solid(film(c), t.r), over(solid(tint * ${edge}, back * .95), light(tint * t.b * mix(.08, .30, big())))); }`);
const GOLD_NAME = metalName("vec3(1., .74, .30)", "vec3(.42, .27, .12)", ".30");
const CHROME = metalName("mix(vec3(.90, .94, 1.), ramp(p), uSeed > .5 ? .5 : .10)", "vec3(.16, .20, .30)", ".20");

const NEON = scene(`
vec4 paint(vec2 p){ vec3 t = T(p); vec3 hue = ramp(p); float A = uRes.x / uRes.y, cell = floor((p.x + A) / em() * .9), k = floor(uT * 22.); float bad = step(.86, h2(vec2(cell, 4.))) , fl = 1. - bad * step(.55, h2(vec2(cell, k))) * step(.72, fract(uT * .11 + h1(cell))) * .75; fl *= .96 + .04 * sin(uT * 60.);
  float core = smoothstep(.62, .98, t.g * .55 + t.r * .45), wall = t.r; vec3 c = uDark > .5 ? mix(hue * .95, mix(hue, vec3(1), .88), core * fl) : mix(hue * .75, hue * .45, core); c *= mix(.42, 1., fl); return over(solid(c, wall), light(hue * (t.b * 1.35 + t.g * .5) * mix(.62, 1., big()) * fl)); }`);

const HOLO = scene(`
vec4 paint(vec2 p){ vec3 t = T(p); vec2 q = p / em(); vec3 n = bevel(p, 2.4); float lean = uData[1].x * 5. + uData[1].y * 3. + sin(uT * .45) * 1.8; vec2 g = q * 3.4, id = floor(g); float dir = h2(id) * PI, facet = dot(fract(g) - .5, vec2(cos(dir), sin(dir)));
  float ph = q.x * .9 - q.y * 1.4 + facet * 1.0 + lean + n.x * .7; vec3 c = .5 + .5 * cos(ph + vec3(0., 2.1, 4.2)); c = pow(c, vec3(.75)); float foil = .60 + .55 * pow(.5 + .5 * sin(dir * 2. + lean * 2.3), 3.); c = mix(vec3(.90, .93, 1.), c, .62) * (mix(.92, .72, big()) + mix(.12, .38, big()) * foil); float sp = pow(sat(sin(h2(id + 3.) * 40. + lean * 3.)), 20.);
  c += sp * .8 + pow(sat(dot(n, normalize(vec3(-.35, .55, .75)))), 18.) * .30; if (uDark < .5) c *= .60; return over(solid(sat(c), t.r), light(c * t.b * .28)); }`);

const MAGMA = scene(`
vec4 paint(vec2 p){ vec3 t = T(p); vec2 q = p / em(); vec2 w = vec2(fbm(q * 1.5 + uT * .10), fbm(q * 1.5 + 8. - uT * .08)); float m = fbm(q * 2.4 + (w - .5) * 2.8 + vec2(uT * .10, -uT * .05)); float vein = 1. - smoothstep(.0, .085, abs(m - .45)), pool = max(smoothstep(.47, .60, m), .62 * (1. - big())); vec3 n = bevel(p, 2.);
  vec3 rock = vec3(.26, .15, .13) * (.75 + 1.4 * sat(dot(n, normalize(vec3(-.4, .6, .6)))) ) + (h2(floor(q * 26.)) - .5) * .035; vec3 lava = mix(vec3(.95, .20, .03), vec3(1., .82, .34), sat(vein * .55 + pool * .8 + .20 * sin(uT * 1.6 + m * 9.))); float hot = sat(vein + pool); vec3 c = mix(rock + vec3(.75, .16, .03) * .38, lava, hot);
  if (uDark < .5) c *= .80; return over(solid(c, t.r), light(vec3(1., .33, .06) * (t.b * .85 + t.g * .25) * mix(.5, 1., big()) * (.55 + .45 * sin(uT * 1.3 + q.x)))); }`);

/** Keys from PROFILE_NAME_EFFECTS. */
export const NAME_SCENES: Record<string, FxScene> = {
  shine: SHINE, glow: GLOW, rainbow: PEARL, fire: FIRE, ice: ICE, glitch: GLITCH, gold: GOLD_NAME, chrome: CHROME, neon: NEON, holo: HOLO, magma: MAGMA,
};
