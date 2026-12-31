import type { FxScene } from "../engine";
import { FRAME, TOOLS } from "./elementGlsl";
import { SHARDS, splinters } from "./elementSimGlass";
import { shardTables } from "./glassShards";

export const GLASS: FxScene = { ...FRAME, sim: splinters, paint: `${TOOLS}
${shardTables()}
const int COUNT = ${SHARDS};
vec3 bow(float x){ return sat(vec3(1.5 - abs(x * 4. - .7), 1.5 - abs(x * 4. - 2.), 1.5 - abs(x * 4. - 3.3))); }
// abstand zum rand und die nächste kante
float cutout(vec2 q, int id, out vec2 way){
  float d = 1.006 - length(q); way = -q / max(length(q), .1);
  for (int j = 0; j < 4; j++) { vec3 e = EDGE[id * 4 + j]; float k = dot(q, e.xy) - e.z + .007; if (k > d) { d = k; way = e.xy; } }
  return d; }
vec4 shard(vec2 p, float a, int id, vec2 L, inout float shade){
  vec4 s = uData[id], k = RIDGE[id]; vec3 m = MIDDLE[id]; float away = abs(mod(a - m.z + PI, TAU) - PI); if (away > .75) return vec4(0);
  vec2 q = rot(-s.y) * (p - m.xy * (1. + s.x)) + m.xy, way, w2;
  shade = max(shade, .6 * smoothstep(.070, -.02, cutout(q - rot(-s.y) * vec2(.030, -.038), id, w2)));
  float d = cutout(q, id, way), on = sat(.5 - d * uPx); if (on <= 0.) return vec4(0);
  float px = 1. / uPx, chance = h1(float(id) + 4.), bevel = max(.020, 1.5 * px), rim = smoothstep(-bevel - .5 * px, -bevel + .5 * px, d);
  // grat von der spitze nach innen, zwei flächen je scherbe
  vec2 v = q - k.xy, dir = normalize(k.zw), side = vec2(dir.y, -dir.x); float x = dot(v, side), half_ = clamp(x * uPx, -1., 1.), ridge = smoothstep(1.3 * px + .002, .2 * px, abs(x));
  vec2 face = rot(s.y) * side * half_, lean = s.zw + (vec2(h1(float(id) + 9.), chance) - .5) * .35 + face * .42; way = rot(s.y) * way;
  float hit = dot(normalize(vec3(lean, 1.)), normalize(vec3(L, .75))), flare = pow(sat(hit * 1.02), 16.), calm = smoothstep(.35, .95, hit), depth_ = sat(-d / .11);
  vec3 tint = mix(uAcc, kin(uAcc, .7), chance * .6); tint = max(mix(vec3(lum(tint)), tint, 1.7), tint * .4); vec3 deep = tint * tint * mix(.30, .17, uDark);
  float stripe = fract(dot(p, L) * 1.15 + dot(lean, L) * 1.7 + float(id) * .23), pane = smoothstep(.0, .03, stripe) * smoothstep(.55, .03, stripe);
  vec2 back; float under = cutout(q * 1.0 - lean * .10, id, back), ghost = smoothstep(1.4 * px + .004, 0., abs(under + .055)) * step(d, -bevel);
  vec3 c = mix(deep, tint, sat(calm * .80 + .55 * (1. - depth_) * (1. - depth_) + .06)) * (.70 + .55 * calm) + mix(tint, vec3(1), .7) * (flare * 1.1 + pane * .34 * calm + ghost * .22);
  // licht sammelt sich in der spitze und an der fernen kante
  float tip = exp(-dot(v, v) * 60.), glide = fract(uT * .11 + chance * 3.), beam = exp(-pow((length(q) - 1.02 - glide * 1.1) / .030, 2.)) * smoothstep(.0, .1, glide) * smoothstep(.55, .4, glide);
  c += mix(tint, vec3(1), .35) * tip * .42 + mix(tint, vec3(1), .6) * beam * .8 + tint * exp(under * 26.) * .35;
  float to = dot(way, L), fire = fract(to * .8 + dot(p, vec2(.8, -.6)) * 1.3 + chance), spread = smoothstep(0., .1, fire) * smoothstep(1., .9, fire);
  vec3 cutc = tint * (.35 + .35 * to) + mix(bow(fire), vec3(1), .18) * spread * (.18 + .75 * to * to) + vec3(1.1) * pow(sat(to), 3.);
  c = mix(c, cutc, rim); c += mix(tint, vec3(1), .5) * ridge * (1. - rim) * (.25 + .6 * flare);
  // farbsaum neben dem grat
  c += bow(sat(.5 + x * 9.)) * exp(-pow((x - .01) / .055, 2.)) * smoothstep(.62, .95, sin(chance * 40. + uT * .5 + lean.x * 6.)) * .55 * (1. - rim);
  float run = uData[12].x * exp(-pow((mod(m.z - uData[12].y + PI, TAU) - PI) * 1.1, 2.)); c += mix(tint, vec3(1), .7) * run * (.3 + rim + flare);
  float alpha = .74 + .25 * lum(c) + .3 * rim; if (uDark < .5) alpha += .15;
  return solid(film(c * 1.05), sat(alpha) * on); }
vec4 paint(vec2 p){
  float r = length(p); if (r < .80 || r > 1.6) return vec4(0);
  float la = 2.25 + .7 * sin(uT * .41); vec2 L = vec2(cos(la), sin(la)); if (uMouse.x < 9.) L = normalize(mix(L, uMouse / max(length(uMouse), .1), sat(length(uMouse) * 1.2)));
  float shade = 0.; vec4 c = vec4(0);
  float a = atan(p.y, p.x); for (int j = 0; j < COUNT; j++) c = over(shard(p, a, j, L, shade), c);
  float burst = uData[12].z; vec3 warm = mix(uAcc, vec3(1), .35);
  vec4 bed = over(light(warm * exp(-abs(r - 1.01) * 16.) * (.35 + .5 * uData[12].x + .5 * burst)), solid(vec3(0), shade * mix(.55, 1., uDark)));
  return over(c, bed) * smoothstep(1.6, 1.56, r);
}` };
