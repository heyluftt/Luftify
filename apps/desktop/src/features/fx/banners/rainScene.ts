import { DATA_SLOTS, type FxScene, type FxSim } from "../engine";

const DROPS = 13;
const WIPES = DATA_SLOTS - DROPS * 2;
const between = (from: number, to: number) => from + Math.random() * (to - from);
// muss zu path() im shader passen
const path = (y: number, seed: number) => Math.sin(y * 3.7 + seed) * .045 + Math.sin(y * 9.1 + seed * 2.3) * .014;

interface Drop { x: number; y: number; r: number; v: number; hold: number; seed: number; from: number; wet: number }

// slot 2n: x, y, radius, tempo; 2n+1: anfang der spur, nässe, seed. danach die wischpunkte
function rain(): FxSim {
  const data = new Float32Array(DATA_SLOTS * 4);
  const fresh = (y: number, r: number): Drop => ({ x: between(-1, 1), y, r, v: 0, hold: between(.4, 7), seed: between(0, 6), from: y, wet: 1 });
  const drops = Array.from({ length: DROPS }, () => fresh(between(-.7, 1), between(.05, .12)));
  const wipes = Array.from({ length: WIPES }, () => ({ x: 99, y: 99, left: 0 }));
  const salt = Math.floor(between(1, 60));
  let wipe = 0;
  return { data, step(dt, time, input) {
    const at = (drop: Drop) => drop.x * input.aspect + path(drop.y, drop.seed);
    for (const [index, drop] of drops.entries()) {
      drop.hold -= dt;
      drop.r = Math.min(.15, drop.r + dt * .0022);
      const stuck = Math.sin(time * 1.3 + drop.seed * 5) + Math.sin(time * 3.1 + drop.seed) < -.9;
      const goal = drop.hold > 0 ? 0 : stuck ? .03 : .22 + drop.r * 7;
      drop.v += (goal - drop.v) * Math.min(1, dt * (stuck ? 9 : 3.4));
      drop.y -= drop.v * dt;
      drop.r -= drop.v * dt * .011;
      if (drop.from > drop.y) drop.from -= dt * .05;
      if (input.over && Math.hypot(at(drop) - input.x, drop.y - input.y) < drop.r + .08) drop.hold = 0;
      if (drop.y < -1.2) { drop.y = -1.25; drop.v = 0; drop.wet -= dt * .45; }
      if (drop.wet <= 0 || drop.r < .02) drops[index] = fresh(between(.75, 1.2), between(.045, .085));
    }
    for (const one of drops) for (const two of drops) {
      if (one === two || one.y < two.y || one.v < .05 || two.y < -1.1) continue;
      if (Math.hypot(at(one) - at(two), one.y - two.y) > (one.r + two.r) * .8) continue;
      two.r = Math.min(.16, Math.hypot(one.r, two.r));
      two.hold = 0;
      two.v = Math.max(one.v, two.v);
      Object.assign(one, fresh(between(.7, 1.2), between(.04, .07)));
    }
    const last = wipes[wipe]!;
    if (input.over && Math.hypot(input.x - last.x, input.y - last.y) > .13) { wipe = (wipe + 1) % WIPES; Object.assign(wipes[wipe]!, { x: input.x, y: input.y, left: 1 }); }
    for (const [index, drop] of drops.entries()) {
      data.set([drop.x * input.aspect, drop.y, drop.r, Math.min(1, drop.v), drop.from, drop.wet, drop.seed, salt], index * 8);
    }
    for (let index = 0; index < WIPES; index++) {
      const spot = wipes[(wipe - index + WIPES) % WIPES]!;
      const next = wipes[(wipe - index - 1 + WIPES) % WIPES]!;
      spot.left = Math.max(0, spot.left - dt * .3);
      const joined = index < WIPES - 1 && next.left > 0 && Math.hypot(spot.x - next.x, spot.y - next.y) < .8;
      data.set([spot.x, spot.y, spot.left, joined ? 1 : 0], (DROPS * 2 + index) * 4);
    }
  } };
}

export const RAIN: FxScene = { extent: 1, sim: rain, paint: `
float path(float y, float s){ return sin(y * 3.7 + s) * .045 + sin(y * 9.1 + s * 2.3) * .014; }
vec3 lamp(float i){ return mix(turn(uAcc, (h1(i + 3.) - .5) * 1.5), mix(vec3(1., .70, .36), vec3(1., .93, .82), h1(i + 6.)), step(.45, h1(i + 1.))); }
// die straße draußen, so wie ein tropfen sie sieht
vec3 street(vec2 q, float s){
  vec3 k = mix(uAcc * .05, uAcc * .42, smoothstep(-.8, .0, q.y)); k = mix(k, mix(turn(uAcc, -.25), vec3(1), .62), smoothstep(-.08, .85, q.y));
  for (float i = 0.; i < 4.; i++) { vec2 at = vec2(h1(i + s) * 1.7 - .85, h1(i * 3. + s) * .7 - .62); k += lamp(i + s) * (1. - smoothstep(.07, .22, length(q - at))) * .9; }
  return k; }
vec4 lens(vec2 v, float r, float s){
  float d = length(v) / r, soft = 1.4 / (uPx * r); vec2 low = v + vec2(-.05, .20) * r;
  float shade = (1. - smoothstep(.70, 1.32, length(low) / r)) * .42; if (d > 1.) return vec4(0, 0, 0, shade * smoothstep(1., 1. + soft, d));
  vec3 n = vec3(v / r, sqrt(1. - d * d)); vec3 k = street(-n.xy * (1.05 + .35 * d) + vec2(0, .06), s);
  k *= 1. - .82 * smoothstep(.72, 1., d) * smoothstep(-.55, .35, n.y); k += mix(uAcc, vec3(1), .75) * smoothstep(.70, .90, d) * smoothstep(1., .93, d) * smoothstep(-.35, -.95, n.y) * .75;
  float win = smoothstep(.10, .06, abs(n.x + .36 + n.y * .12) - .07) * smoothstep(.12, .07, abs(n.y - .46) - .11); k += win * 1.1;
  return over(solid(film(k * 1.15), (1. - smoothstep(1. - soft, 1., d)) * .96), vec4(0, 0, 0, shade)); }
// ruhende tropfen im raster, gewischt heißt kleiner
vec4 still(vec2 p, float cells, float keep, float dry, float s){
  vec2 g = (p + vec2(0, noise(p.xx * 3. + s) * .16)) * cells + s * 7.3 + uData[1].w * 3., id = floor(g); float dice = h2(id + s); if (dice > keep) return vec4(0);
  float r = mix(.09, .35, pow(h2(id + s + 4.), 3.4)); vec2 at = (h22(id + s + 2.) - .5) * (1. - r * 2.3); vec2 v = fract(g) - .5 - at;
  float life = fract(h2(id + s + 9.) + uT * .018); r *= smoothstep(0., .12, life) * smoothstep(1., .985, life) * (1. - dry); if (r * uPx / cells < .7) return vec4(0);
  float bend = atan(v.y, v.x); v *= 1. + .055 * sin(bend * 2. + dice * 60.) + .04 * sin(bend * 3. + dice * 90.); v.y *= .93; return lens(v / cells, r / cells, floor(dice * 90.)); }
vec4 paint(vec2 p){
  float zoom = clamp(95. / uPx, 1., 2.1), dry = 0.; vec4 c = vec4(0), run = vec4(0);
  for (int i = ${DROPS * 2}; i < 32; i++) { vec4 w = uData[i]; if (w.z <= 0.) continue; vec2 v = p - w.xy; float t = 0.; if (w.w > .5) { vec2 to = uData[i + 1].xy - w.xy; t = sat(dot(v, to) / max(dot(to, to), 1e-4)); v -= to * t; w.z = mix(w.z, uData[i + 1].z, t); }
    dry = max(dry, (1. - smoothstep(.11, .19, length(v) + .04 * noise(p * 14.))) * smoothstep(0., .6, w.z)); }
  for (int i = 0; i < ${DROPS}; i++) {
    vec4 d = uData[i * 2], e = uData[i * 2 + 1]; float r = d.z * zoom, mid = d.x + path(p.y, e.z); if (abs(p.x - mid) > r * 2.2 + .1) continue;
    float up = p.y - d.y, len = e.x - d.y, w = r * (.62 + .16 * sin(p.y * 13. + e.z * 9.)) * mix(1., .72, sat(up * 1.4)), x = p.x - mid;
    float on = smoothstep(0., .04, up) * (1. - smoothstep(len - .12, len + .02, up)) * e.y, track = (1. - smoothstep(w * .72, w, abs(x))) * on; dry = max(dry, track);
    float side = x / max(w, .001); run = over(run, solid(mix(uAcc, vec3(1), .7), track * (.05 + .34 * smoothstep(.35, .95, side) + .16 * smoothstep(-.6, -.95, side)))); run = over(run, vec4(0, 0, 0, track * .22 * smoothstep(-.1, -.75, side)));
    float row = 8.5 / zoom, id = floor(p.y * row), b = h1(id + e.z * 7.); vec2 at = vec2(d.x + path((id + .5) / row, e.z) + (h1(id + 5.) - .5) * w * .7, (id + .3 + .4 * b) / row);
    if (at.y > d.y + r * 1.5 && at.y < e.x && b > .28) c = over(c, lens(p - at, r * mix(.10, .27, h1(id + e.z)) * e.y, floor(b * 90.)));
    vec2 v = p - vec2(d.x + path(d.y, e.z), d.y); float tail = max(v.y, 0.); v.x *= 1. + tail / r * (.22 + d.w * .75); v.y *= v.y > 0. ? mix(.90, .52, d.w) : 1.06; v.x += sin(v.y / r * 2.1 + e.z) * r * .05; c = over(lens(v, r, floor(e.z * 9.)), c);
  }
  float s = 1. / zoom; c = over(c, still(p, 4.3 * s, .42, dry, 1.)); c = over(c, still(p, 9. * s, .46, dry, 2.)); c = over(c, still(p, 19. * s, .62, dry, 3.));
  c = over(c, run);
  float cloud = fbm(p * 1.7 + vec2(uT * .015, 4.)), mist = (.13 + .34 * smoothstep(.25, .75, cloud) + .10 * smoothstep(.2, -1., p.y)) * (1. - dry * .92);
  float dew = h2(floor(p * 62. * s)); vec2 f = fract(p * 62. * s) - .5; mist += (1. - dry) * smoothstep(.42, .1, length(f)) * step(.55, dew) * (.10 * f.y * -2. + .05);
  float A = uRes.x / uRes.y; vec4 glow = vec4(0);
  for (float i = 0.; i < 10.; i++) { float j = i + uData[1].w; vec2 at = vec2((h1(j + 2.) * 2. - 1.) * A, h1(j + 13.) * 1.25 - .95); float R = mix(.13, .34, h1(j + 21.)), q = length(p - at) / R; float beat = .65 + .35 * sin(uT * (.3 + h1(i) * .5) + i * 2.);
    vec3 hue = mix(lamp(j), vec3(1), .18); glow = over(glow, solid(hue, beat * ((1. - smoothstep(.82, 1.03, q)) * (.26 + .14 * smoothstep(.55, .98, q)) + .20 * exp(-q * q * .8)))); }
  c = over(c, glow); c = over(c, solid(mix(uAcc, vec3(1), .62), mist * mix(.55, .72, uDark)));
  return c;
}` };
