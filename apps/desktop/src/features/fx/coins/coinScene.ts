import { DATA_SLOTS, type FxScene, type FxSim } from "../engine";

export const ATLAS_COLUMNS = 6;

// tier: 0 roh, 1 bronze, 2 silber, 3 gold, 4 obsidian
export const COIN = `
float icon(float id, vec2 q, float k){ if (max(abs(q.x), abs(q.y)) > .98) return 0.; vec2 c = vec2(mod(id, 6.), 5. - floor(id / 6.)); vec3 t = texture(uTex, (c + (q * .94 * .5 + .5)) / 6.).rgb; return mix(t.r, t.g, k); }
float relief(vec2 q, float id){ float r = length(q); float h = smoothstep(.99, .95, r) * smoothstep(.80, .845, r) * .9; h += icon(id, q / .60, .55) * .85 * step(r, .80); float bead = cos(atan(q.y, q.x) * 44.) * .5 + .5; h += smoothstep(.035, .0, abs(r - .745)) * bead * .35; return h; }
vec3 tintOf(float tier){ return tier < .5 ? vec3(.30, .33, .39) : tier < 1.5 ? vec3(.93, .53, .31) : tier < 2.5 ? vec3(.86, .90, .97) : tier < 3.5 ? vec3(1., .75, .32) : vec3(.10, .105, .135); }
vec4 coin(vec2 v, float id, float tier, vec2 tilt, float roll, float px){
  float cx = cos(tilt.x), sx = sin(tilt.x), cy = cos(tilt.y), sy = sin(tilt.y); vec3 N = vec3(sx * cy, sy, cx * cy), X = vec3(cx, 0., -sx), Y = cross(N, X); float th = .085, R = .90; vec3 hit = vec3(0); float best = -9., part = 0.; vec2 q = vec2(0); vec3 nl = vec3(0);
  float s = N.z > 0. ? 1. : -1.; { float z = (s * th - dot(v, N.xy)) / N.z; vec3 P = vec3(v, z); vec2 l = vec2(dot(P, X), dot(P, Y)); if (dot(l, l) < R * R) { best = z; part = 1.; q = l; } }
  float edgeCover = 0.; if (part < .5) { vec3 d = vec3(0, 0, 1), P = vec3(v, 0); vec2 o2 = vec2(dot(P, X), dot(P, Y)), d2 = vec2(X.z, Y.z); float a = dot(d2, d2), b = dot(o2, d2), c = dot(o2, o2) - R * R, disc_ = b * b - a * c; if (a > 1e-4 && disc_ > 0.) { float z = (-b + sqrt(disc_)) / a; vec3 H = vec3(v, z); if (abs(dot(H, N)) <= th) { part = 2.; vec2 l = o2 + d2 * z; nl = (X * l.x + Y * l.y) / R; q = l; } } }
  if (part < .5) return vec4(0); vec3 tint = tintOf(tier), n; float dark_ = 0., ic = 0.;
  if (part < 1.5) { vec2 u = rot(roll) * (q / R); if (s < 0.) u.x = -u.x; float e = max(.014, 1.1 / px), h = relief(u, id); vec2 g = vec2(relief(u + vec2(e, 0), id) - h, relief(u + vec2(0, e), id) - h) / e; g = rot(-roll) * g; if (s < 0.) g.x = -g.x; n = normalize(X * (-g.x * .105) + Y * (-g.y * .105) + N * s); ic = icon(id, u / .60, .0) * step(length(u), .8); dark_ = (1. - smoothstep(.0, .3, h)) * .42; }
  else { float a = atan(q.y, q.x) + roll; n = normalize(nl + .35 * vec3(-nl.y, nl.x, 0.) * sin(a * 70.)); dark_ = .25; }
  float st = studio(mirror(n)); vec3 c;
  if (tier > 3.5) { c = tint * (.5 + st * .75) + vec3(.30, .34, .44) * pow(st, 1.5) * .24; vec3 gold = metal(n, vec3(1., .74, .33), 0.) ; float r = length(q) / R; c = mix(c, gold * 1.05, part > 1.5 ? 1. : max(ic, smoothstep(.83, .86, r))); }
  else if (tier < .5) { vec3 day = vec3(.66, .69, .76); c = mix(day * (.62 + st * .34) * (1. - dark_ * .5), tint * (.22 + st * .30), uDark); c += mix(day, tint, uDark) * ic * mix(-.14, .22, uDark); }
  else { c = tint * (st * .92 + mix(.42, .16, uDark)) * (1. - dark_); c += vec3(1) * pow(sat(st - 1.), 1.6) * .6; c = mix(c, c * 1.12, ic); }
  float r = length(q) / R; float a = part > 1.5 ? 1. : 1.; return vec4(film(c * 1.15), a);
}
// kanten glätten: vier proben je pixel
vec4 smoothCoin(vec2 v, float id, float tier, vec2 tilt, float roll, float px){ vec4 c = vec4(0); for (int i = 0; i < 4; i++) { vec2 o_ = (vec2(i & 1, i >> 1) - .5) * .55 / px; c += coin(v + o_, id, tier, tilt, roll, px); } return c * .25; }
`;

const balance = (push = 0) => (): FxSim => {
  const data = new Float32Array(DATA_SLOTS * 4);
  let ax = 0, ay = 0, vx = 0, vy = 0, spun = 0, spin = push, was = false;
  const phase = Math.random() * 6;
  return { data, step(dt, time, input) {
    const goalX = input.over ? input.x * .62 : Math.sin(time * .7 + phase) * .20;
    const goalY = input.over ? input.y * .55 : Math.cos(time * .55 + phase) * .12;
    vx += ((goalX - ax) * 58 - vx * 7) * dt;
    vy += ((goalY - ay) * 58 - vy * 7) * dt;
    ax += vx * dt;
    ay += vy * dt;
    if (input.over && !was) spin += Math.max(-13, Math.min(13, input.vx * 2.2));
    if (input.down && input.over) spin += 60 * dt * (input.x < 0 ? -1 : 1);
    was = input.over;
    spin *= Math.exp(-dt * .9);
    // läuft auf der nächsten seite aus
    if (Math.abs(spin) < 5) spin += (-Math.sin(spun) * 26 - spin * 2.2) * dt;
    spun += spin * dt;
    data[0] = ax + spun;
    data[1] = ay;
  } };
};

/** uParams: icon, tier. */
export const MEDAL: FxScene = { extent: 1, sim: balance(), paint: `${COIN}
vec4 paint(vec2 p){ vec4 c = smoothCoin(p, uParams.x, uParams.y, uData[0].xy, 0., uPx); vec2 s = (p + vec2(-.03, .10)) / vec2(max(.25, abs(cos(uData[0].x))), 1.); float sh = smoothstep(1.02, .72, length(s)) * .30; return over(c, vec4(vec3(0), sh)); }` };
/** Comes in spinning. */
export const MEDAL_WON: FxScene = { ...MEDAL, sim: balance(24) };
