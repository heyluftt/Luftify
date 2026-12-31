import { nameScene } from "./nameKit";

export const ICE = nameScene(`
vec4 paint(vec2 p){ vec4 t = T(p); if (t.b <= 0.) return vec4(0); vec2 q = p / em(); float D = dist(t), B = big(), y = rise(q), d = max(0., -D), px = 1. / (uPx * em()); vec3 deep = vec3(.04, .30, .66), mid = vec3(.36, .76, .98), pale = vec3(.88, .97, 1.); vec4 r = vec4(0);
  if (t.r > 0.) { vec3 n = form(p, .080, .95); float s = studio(spin(mirror(n), uData[1].x * .8 + .25 * sin(uT * .4))); vec3 c = mix(mix(mid, deep, .35 * B), mix(mid, pale, .35), smoothstep(-.1, .9, y)); c = mix(c, deep, .55 * B * smoothstep(.2, .9, -n.y)); c += pale * s * mix(.14, .30, B);
    vec2 a = q * 1.35 + vec2(noise(q * 2.) * .35, 0.); float cut = min(abs(fract(a.x + a.y * .8) - .5), abs(fract(a.x * .7 - a.y * 1.3 + .3) - .5)); c += vec3(1) * (1. - smoothstep(.006, .026, cut)) * .50 * B * smoothstep(.02, .05, D); c = mix(c, vec3(1), (1. - smoothstep(.004, .024, D)) * .62); if (uDark < .5) c = mix(deep * .75, c * .72, .55); r = solid(sat(c), t.r); }
  vec3 h = hang(q, mix(.31, .20, B), mix(.20, .34, B), .030); float ic = 1. - smoothstep(h.y - .8 * px, h.y + .8 * px, abs(h.x)); vec3 ice = mix(pale, mid, .25 + .5 * h.z) + vec3(1) * smoothstep(.4, 0., abs(h.x / max(h.y, .001) + .35)) * .4; if (uDark < .5) ice *= .72; r = over(r, solid(sat(ice), ic * .95));
  float thick = .060 + .055 * noise(vec2(q.x * 5.5, 2.)), up = S(p - vec2(0., .035) * em()), under = S(p + vec2(0., thick) * em()); float snow = smoothstep(-px, px, up) * smoothstep(.012, -.012, under); r = over(solid(uDark > .5 ? vec3(1.) - vec3(.16, .07, .0) * smoothstep(.03, .0, -under) : vec3(.46, .73, .94), snow), r);
  vec2 g = q * 2.3, id = floor(g); vec2 at = (fract(g) - .5 - (h22(id) - .5) * .5) / 2.3; float tw = pow(sat(sin(uT * 1.1 + h2(id) * 30.)), 18.) * smoothstep(-.02, .02, D); return r + light(vec3(1) * star(at, .17) * tw * B) + light(mid * (exp(-d * 9.) * .32) * smoothstep(0., .3, t.b)) * (1. - r.a); }`);

export const GLITCH = nameScene(`
vec4 paint(vec2 p){ vec2 q = p / em(); float px = 1. / (uPx * em()), f = fract((uT - 1.5) / 2.9) * 2.9, n0 = floor((uT - 1.5) / 2.9), tick = floor(uT * 14.) + 7.; float on = step(f, .42) * step(.12, h1(tick)) + step(abs(f - 1.55), .05); on = min(on, 1.);
  // ein riss wandert immer durch, das andere kommt in schüben
  float tear = fract(uT * .19 + .06) * 1.9 - .45, y = rise(q), slip = step(abs(y - tear), .070) * mix(.05, .085, big()); float rows = mix(4., 11., h1(tick)), row = floor((y + 2.) * rows), pick = step(.52, h2(vec2(row, tick))); float cut = on * pick * (h2(vec2(row + 3., tick)) - .5) * mix(.20, .58, big()) + slip;
  float sp = max(.026, px * 1.1) + on * mix(.04, .075, big()) * h1(tick + 5.); q.x += cut; vec2 o = q * em(); float a = T(o - vec2(sp, 0.) * em()).r, b = T(o).r, c = T(o + vec2(sp, 0.) * em()).r;
  vec3 body = uSeed > .5 ? ramp(q) : (uDark > .5 ? vec3(.97) : vec3(.10)); vec3 A1 = vec3(.0, .92, 1.), B1 = vec3(1., .05, .32); if (uDark < .5) { A1 *= vec3(0., .72, .85); if (uSeed > .5) body *= .6; } vec4 back = over(solid(A1, a), solid(B1, c));
  body *= 1. - .22 * on * step(.5, fract(q.y * 14.)); vec4 r = over(solid(body, b), back); float bx = floor(q.x * 2.6), by = floor(q.y * 11.), hit = on * step(.955, h2(vec2(bx, by) + tick)) * step(abs(y - .5), .8); r = over(solid(mix(A1, B1, step(.5, h1(tick + by))), hit * T(vec2(q.x, 0.) * em()).b), r); return r; }`);
