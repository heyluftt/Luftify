import { nameScene } from "./nameKit";

export const SHINE = nameScene(`
vec4 paint(vec2 p){ vec4 t = T(p); if (t.b <= 0.) return vec4(0); vec2 q = p / em(); float y = rise(q), W = half_() + 1.; vec3 hue = ramp(q), deep = vivid(hue, 1.9);
  float at = mix(-W, W, every(4.2, 1.7)), x = q.x + q.y * .5 - at, band = exp(-x * x * 26.), wideb = exp(-x * x * 2.6), rest = exp(-pow((q.x + q.y * .5 - sin(uT * .55) * (W - 1.) * .8 - uData[1].x * .6) * 1.7, 2.)); vec4 r = vec4(0);
  if (t.r > 0.) { vec3 n = form(p, .085, .95); vec3 c = mix(deep * mix(.88, .70, big()), mix(hue, vec3(1), .42), smoothstep(-.25, .95, y + n.y * .55));
    c += (mix(hue, vec3(1), .6)) * smoothstep(.35, .75, n.y - n.x * .35) * .9; c *= 1. - .45 * smoothstep(.35, .95, -n.y);
    if (uDark < .5) c = mix(deep * .30, deep * .74, smoothstep(-.2, 1., y + n.y * .6)) + hue * smoothstep(.45, .8, n.y - n.x * .35) * .35; vec3 fr = exp(-pow(vec3(x + .10, x, x - .10) * 4.2, vec3(2.))); c = uDark > .5 ? mix(c, vec3(1), band * .95) + fr * .42 * hue + wideb * .30 * hue : mix(c, mix(deep, vec3(1), .22), max(band * .9, wideb * .35)); c = mix(c, mix(hue, vec3(1), .72), rest * .55 * smoothstep(-.35, .3, n.y + .15) * (.35 + .65 * uDark)); r = solid(sat(c), t.r); }
  float d = max(0., -dist(t)); vec4 glow = light(deep * (exp(-d * 9.) * wideb * .75 + exp(-d * 16.) * .22)); return over(r, glow); }`);

export const GLOW = nameScene(`
vec4 paint(vec2 p){ vec4 t = T(p); if (t.b <= 0.) return vec4(0); vec2 q = p / em(); vec3 hue = ramp(q), deep = vivid(hue, uDark > .5 ? 1.3 : 1.8); float d = max(0., -dist(t));
  float wave = .5 + .5 * sin(q.x * 1.1 - uT * 1.5), k = .55 + .60 * wave * wave; float halo = exp(-d * 24.) * mix(.25, .55, big()) + exp(-d * mix(8., 6.5, big())) * mix(.55, .75, big()); halo *= smoothstep(0., .25, t.b) * k;
  vec3 c = mix(mix(hue, vec3(1), .55), vec3(1), .25 + .75 * wave); if (uDark < .5) c = mix(deep * .40, deep * .60, wave); vec3 more = vec3(0);
  for (float i = 0.; i < 7.; i++) { float s = uT * (.16 + .10 * h1(i)) + h1(i + 4.), id = floor(s) * 3. + i, l = fract(s); vec2 m = vec2((h1(id) * 2. - 1.) * (half_() - .7) + sin(l * 5. + id) * .10, mix(-.45, .85, l)) - q; float g = max(.022, .8 / (uPx * em())); more += mix(hue, vec3(1), .5) * exp(-dot(m, m) / (g * g)) * sin(l * PI); }
  if (uDark < .5) halo *= .6; return over(solid(c, t.r), light(deep * halo + more)); }`);

export const NEON = nameScene(`
// erst zünden, danach fällt ab und zu einer aus
float lit(float a){ float s = uT - .15 - a * .9; if (s < 0.) return 0.; if (s < .5) return step(.45, h1(floor(uT * 24.) + a * 91.)) * (.4 + s); float bad = step(.80, fract(a * 7.31 + floor(uT / 7.) * .37)), f = fract(uT / 7.) * 7.; return bad > .5 && f > 5.6 && f < 6.3 ? .25 + .75 * step(.5, h1(floor(uT * 20.))) : 1.; }
vec4 paint(vec2 p){ vec4 t = T(p); if (t.b <= 0.) return vec4(0); vec2 q = p / em(); vec3 hue = vivid(ramp(q), 1.7); float D = dist(t), d = max(0., -D), on = lit(t.a), B = big(); float room = (on + lit(T(p + vec2(.22 * em(), 0.)).a) + lit(T(p - vec2(.22 * em(), 0.)).a)) / 3.;
  float core = smoothstep(mix(.004, .022, B), mix(.042, .048, B), D); vec3 glass = hue * mix(.34, .20, B) + vec3(.10); vec3 c = mix(hue * mix(1., .88, B), mix(hue, vec3(1), .94), core); if (uDark < .5) c = mix(hue * .46, hue * .90 + .16, core * .9 * B); c = mix(glass, c, on);
  float halo = exp(-d * 26.) * .62 + exp(-d * 6.) * .42; halo *= smoothstep(0., .3, t.b) * room; return over(solid(c, t.r), light(hue * halo)); }`, { warm: 0 });
