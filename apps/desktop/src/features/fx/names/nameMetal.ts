import { nameScene } from "./nameKit";

// sky und ground bekommen die höhe im spiegelbild
const cast = (extra: string, hot: string, dark: string, glow: string) => nameScene(`
${extra}
vec4 paint(vec2 p){ vec4 t = T(p); if (t.b <= 0.) return vec4(0); vec2 q = p / em(); float D = dist(t), B = big(), W = half_() + .9; vec4 r = vec4(0);
  float at = mix(-W, W, every(5., 1.8)), x = q.x + q.y * .45 - at, sw = exp(-x * x * 16.);
  if (t.r > 0.) { vec3 n = form(p, mix(.080, .050, B), .97), m = mirror(n); float y = rise(q) * 1.25 - .58; float e = y * mix(.95, .80, B) + m.y * mix(.20, .46, B) + (uData[1].y + sin(uT * .5) * .12) * .5 + .035 * sin(q.x * 2.1 + uT * .6 + uData[1].x * 4.);
    vec3 c = world(e, q, B); c += (1. - B) * .10 * uDark; float key = pow(sat(dot(n, normalize(vec3(-.42, .62, .66)))), 22.); c += ${hot} * key * .85; c += ${hot} * sw * (.35 + .75 * sat(n.y + .55)); if (uDark < .5) c *= mix(c * .18 + .36, c * .25 + .62, B); r = solid(sat(c), t.r); }
  vec3 low = ${dark}; float back = T(p + vec2(-.012, .050) * em()).r, line = smoothstep(-.045, -.012, D) * mix(uDark > .5 ? .55 : .15, .8, B); back *= mix(uDark > .5 ? 1. : .3, 1., B); r = over(r, over(solid(low * 1.5, back), solid(low * .55, line)));
  float d = max(0., -D); r = over(r, light(${glow} * (exp(-d * 8.) * (.16 + .4 * sw)) * smoothstep(0., .3, t.b)));
  float s1 = every(5., 1.8), pop = sin(sat(s1 * 1.6 - .1) * PI); vec2 where = vec2(mix(-W + .9, W - .9, .28 + .5 * h1(floor(uT / 5.))), uParams.z * .92 - uParams.y); return r + light(${hot} * star(q - where, .34) * pop * B) * (1. - r.a * .3); }`);

export const GOLD_NAME = cast(`
vec3 world(float e, vec2 q, float B){ vec3 sky = mix(vec3(1., .96, .74), vec3(1., .74, .24), smoothstep(.0, .42, e)); sky = mix(sky, vec3(.80, .46, .08), smoothstep(.45, 1.1, e)); vec3 ground = mix(vec3(.50, .25, .05), vec3(1., .66, .20), smoothstep(-.02, -.34, e)); ground = mix(ground, vec3(1., .90, .55), smoothstep(-.34, -.95, e)); ground = mix(mix(ground, vec3(.98, .68, .22), .62), ground, B); return mix(ground, sky, smoothstep(-.025, .025, e)); }`,
  "vec3(1., .97, .84)", "vec3(.30, .14, .02)", "vec3(1., .66, .16)");

export const CHROME = cast(`
vec3 world(float e, vec2 q, float B){ vec3 tint = uSeed > .5 ? ramp(q) : vec3(.62, .80, 1.); vec3 sky = mix(vec3(1.), mix(tint, vec3(1), .25) * .92, smoothstep(.02, .50, e)); sky = mix(sky, tint * .42, smoothstep(.5, 1.15, e)); vec3 ground = mix(mix(vec3(.05, .065, .11), vec3(.17, .20, .29), uDark), vec3(.66, .71, .80), smoothstep(-.02, -.32, e)); ground = mix(ground, vec3(.98), smoothstep(-.32, -.90, e)); ground = mix(mix(ground, vec3(.84, .88, .96), .70), ground, B); return mix(ground, sky, smoothstep(-.018, .018, e)); }`,
  "vec3(1.)", "vec3(.09, .11, .16)", "vec3(.55, .70, 1.)");
