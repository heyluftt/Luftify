import type { FxScene } from "../engine";
import { bearing, mercury } from "./frameSims";
import { EXTENT } from "./ringFrames";

export const EMBER: FxScene = { extent: EXTENT, paint: `
vec4 paint(vec2 p){
  float r = length(p), up = p.y / max(r, .01), tall = mix(.13, .50, smoothstep(-.8, .95, up));
  vec2 q = vec2(p.x * 3.1, p.y * 1.9 - uT * 1.75 + uSeed);
  float w1 = fbm(q + vec2(0., uT * .2)), n = fbm(q * 1.35 + vec2(w1 * 1.7 - .8, w1 * .9));
  float e = (r - 1.01) / tall, v = 1. - e + (n - .5) * 2.1 * smoothstep(-.1, .55, e) ;
  v *= smoothstep(-.02, .015, r - 1.0);
  vec3 deep = turn(uAcc * uAcc, -.35) * .75, hot = mix(uAcc, vec3(1., .96, .86), .75);
  vec3 c = mix(deep, uAcc * 1.15, smoothstep(.18, .5, v)); c = mix(c, hot, smoothstep(.70, 1.2, v) * smoothstep(1.35, .2, e));
  float a = smoothstep(.12, .42, v) * smoothstep(1.6, 1.42, max(abs(p.x), p.y));
  vec4 fire = solid(c, a);
  vec4 sparks = vec4(0);
  for (float i = 0.; i < 9.; i++) { float s = 1.3 + h1(i) * 1.4, k = uT / s + h1(i + 9.), life = fract(k), id = floor(k) + i * 31.;
    float b = .35 + h1(id) * 2.45; vec2 at = vec2(cos(b), sin(b)) * 1.08 + vec2(sin(life * 7. + id) * .05, life * (.32 + .22 * h1(id + 3.)));
    float g = max(.013 * (1. - life), .6 / uPx); sparks += light(mix(uAcc, hot, .7) * exp(-dot(p - at, p - at) / (g * g)) * (1. - life) * 1.2); }
  vec3 nn; float rw = wide(.018, .9); vec4 t = tube(p, 1.0 + rw, rw, nn);
  vec4 heat = light(uAcc * exp(-max(r - 1., 0.) * 7.) * .32 * step(1., r));
  return over(sparks, over(solid(hot, t.z * .9), over(fire, heat)));
}` };

export const VOLT: FxScene = { extent: EXTENT, paint: `
vec4 paint(vec2 p){
  float r = length(p); vec2 d = p / max(r, 1e-3); vec3 c = vec3(0), hot = mix(uAcc, vec3(1), .82);
  for (float i = 0.; i < 4.; i++) {
    float tick = floor(uT * (11. + i * 3.)) * 3.7 + i * 19., slow = noise(vec3(d * 1.4 + i * 5., uT * 1.3 + i));
    float n = (noise(vec3(d * 4.5 + tick, i)) - .5) + (noise(vec3(d * 13. - tick, i)) - .5) * .55 + (noise(vec3(d * 31. + tick, i)) - .5) * .22;
    float wide_ = .05 + .23 * smoothstep(.5, .85, slow), R = 1.065 + n * wide_, e = abs(r - R);
    float on = smoothstep(.34, .6, slow + .12 * h1(tick)), w = max(.0052, .45 / uPx);
    c += (hot * exp(-pow(e / w, 2.)) * 1.25 + uAcc * .010 / (e + .012) * .5) * (i < 1. ? 1. : on);
  }
  float k = uT * .62, id = floor(k), f = fract(k), b = h1(id) * TAU; vec2 bd = vec2(cos(b), sin(b));
  float flash = exp(-f * 11.) + .6 * exp(-abs(f - .09) * 40.); vec2 l = vec2(dot(p, bd) - 1.02, dot(p, vec2(-bd.y, bd.x)));
  float jag = (noise(vec2(l.x * 14. + id * 7., id)) - .5) * .16 * smoothstep(0., .12, l.x), be = abs(l.y - jag), len = smoothstep(.52, .1, l.x) * step(0., l.x);
  c += (hot * exp(-pow(be / max(.007, .5 / uPx), 2.)) + uAcc * .012 / (be + .02)) * flash * len;
  c += uAcc * flash * .35 * exp(-max(r - 1., 0.) * 6.);
  return light(c * smoothstep(.985, 1.01, r) * smoothstep(1.6, 1.4, r));
}` };

export const GLASS: FxScene = { extent: EXTENT, paint: `
vec4 paint(vec2 p){
  float R = 1.125, w = .125; vec3 n; vec4 t = tube(p, R, w, n); float a = atan(p.y, p.x), x = t.x;
  float la = 2.2 + .35 * sin(uT * .4), toward = cos(a - la), fres = pow(1. - n.z, 2.6);
  vec3 body = mix(vec3(.85, .93, 1.), uAcc, .5) * (.10 + .10 * sat(-x * toward));
  vec3 rainbow = vec3(0);
  for (int i = 0; i < 6; i++) { float k = float(i) / 5.; vec3 hue = sat(vec3(1.5 - abs(k * 4. - .6), 1.5 - abs(k * 4. - 1.9), 1.5 - abs(k * 4. - 3.2)));
    float at = -.58 * toward + (k - .5) * .5 * (1. + .3 * sin(a * 3. + uT * .5)); rainbow += hue * exp(-pow((x - at) / .11, 2.)); }
  rainbow *= .42 * smoothstep(.15, .95, abs(toward));
  float caustic = exp(-pow((x + .62 * toward) / .10, 2.)) * smoothstep(-.2, -1., toward) * 1.0;
  vec3 r = spin(mirror(n), .25 * sin(uT * .4)); float s = pow(sat(studio(r) - .35), 1.5);
  float rim = smoothstep(.80, .97, abs(x)) * .55;
  vec3 c = body + rainbow + vec3(1) * (caustic * .8 + s * .55) + mix(vec3(1), uAcc, .3) * (fres * .30 + rim * (.35 + .65 * sat(toward * sign(x))));
  float alpha = sat(.16 + fres * .35 + max(c.r, max(c.g, c.b)) * .95);
  vec4 outside = light((rainbow + vec3(caustic) * .1) * 0. + mix(vec3(1), uAcc, .4) * exp(-pow((t.y - 1.36) / .06, 2.)) * smoothstep(.55, 1., -toward) * .28);
  if (uDark < .5) c = mix(c, c * .75, .5);
  return over(vec4(sat(c) * t.z, alpha * t.z), outside);
}` };

export const MERCURY: FxScene = { extent: EXTENT, sim: mercury, paint: `
float field(vec2 p){ float s = 0.; for (int i = 0; i < 11; i++) { vec2 v = p - uData[i].xy; float q = uData[i].z; s += exp(-dot(v, v) / (q * q) * 1.25) ; }
  float x = (length(p) - 1.035) / .05; return s + exp(-x * x * 1.3) * .62; }
vec4 paint(vec2 p){
  float r = length(p); if (r < .97 || r > 1.5) return vec4(0);
  float f = field(p), e = .012, lim = .42; vec2 g = vec2(field(p + vec2(e, 0)) - field(p - vec2(e, 0)), field(p + vec2(0, e)) - field(p - vec2(0, e))) / (2. * e);
  float aa = length(g) / uPx, a = smoothstep(lim - aa * .7, lim + aa * .7, f);
  float h = sat((f - lim) / .55); vec3 n = normalize(vec3(-g * .10 * (1. - h * .75), .18 + h * .9));
  vec3 q = spin(mirror(n), .2 * sin(uT * .3)); float s = studio(q); vec3 c = mix(vec3(.86, .89, .95), uAcc, .22) * s;
  c += uAcc * .35 * smoothstep(.2, -.8, q.y); c *= .55 + .45 * smoothstep(0., .25, h);
  return solid(film(c * 1.25), a * smoothstep(.985, 1.0, r));
}` };

export const BEARING: FxScene = { extent: EXTENT, sim: bearing, paint: `
vec4 paint(vec2 p){
  float r = length(p); vec3 n; vec4 c = vec4(0);
  float in_ = smoothstep(.99, 1.0, r) * smoothstep(1.235, 1.225, r); vec3 floor_ = mix(vec3(.035, .04, .05), uAcc * .16, .5) * (.6 + 1.2 * smoothstep(1.02, 1.2, r));
  float shade = 0.;
  for (int i = 0; i < 15; i++) shade = max(shade, exp(-dot(p - uData[i].xy * 1.112 + vec2(-.012, .022), p - uData[i].xy * 1.112 + vec2(-.012, .022)) / .0075));
  c = solid(floor_ * (1. - .85 * shade), in_ * .94);
  float w = wide(.021, .8); vec4 a = tube(p, 1.008, w, n); c = over(solid(metal(n, mix(vec3(.9), uAcc, .45), 0.), a.z), c);
  a = tube(p, 1.224, w, n); c = over(solid(metal(n, mix(vec3(.9), uAcc, .45), 0.), a.z), c);
  for (int i = 0; i < 15; i++) { vec2 v = (p - uData[i].xy * 1.112) / .0895; float d = dot(v, v); if (d > 1.25) continue;
    vec3 m = vec3(v, sqrt(max(0., 1. - d))); vec3 q = mirror(m); float s = studio(q); vec3 k = mix(vec3(.80, .85, .93), uAcc, .15) * (s * 1.05 + .05);
    float scuff = noise(vec3(m.xy * rot(uData[i].z * .15) * 3., uData[i].z * .3 + float(i))); k *= .86 + .22 * scuff;
    k += uAcc * .4 * smoothstep(-.1, -.8, q.y) * (1. - m.z); k += smoothstep(.965, .995, dot(m, normalize(vec3(-.42, .55, .72)))) * 1.4;
    c = over(solid(film(k), 1. - smoothstep(1. - 1.6 / (uPx * .0895), 1. + .5 / (uPx * .0895), sqrt(d))), c); }
  return c * smoothstep(.975, .99, r);
}` };

export const KINTSUGI: FxScene = { extent: EXTENT, paint: `
vec3 cells(vec2 x){ vec2 n = floor(x), f = fract(x), mg, mr; float md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), o_ = h22(n + g) * .86 + .07, r = g + o_ - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  md = 8.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(i, j), r = g + h22(n + g) * .86 + .07 - f; if (dot(mr - r, mr - r) > 1e-4) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); }
  return vec3(md, n + mg); }
vec4 paint(vec2 p){
  float w = .145; vec3 n; vec4 t = tube(p, 1.0 + w, w, n); vec2 q = p * 2.35 + 3. + (vec2(noise(p * 9.), noise(p * 9. + 40.)) - .5) * .35;
  vec3 k = cells(q); float vw = max(.016, .7 / uPx * 2.35), vein = 1. - smoothstep(vw, vw + 1.6 / uPx * 2.35, k.x), bump = exp(-pow(k.x / .06, 2.));
  vec2 tilt = (h22(k.yz + 5.) - .5) * .42; vec3 m = normalize(vec3(n.xy + tilt, n.z)); vec3 r = spin(mirror(m), .3 * sin(uT * .35));
  float s = studio(r); vec3 stone = vec3(.022, .024, .032) + vec3(.42, .46, .55) * pow(s, 1.4) * .30 + uAcc * .16 * pow(1. - m.z, 2.);
  float a = atan(p.y, p.x), run = pow(sat(cos(a - uT * .8 + noise(q) * 1.6)), 14.) + .5 * pow(sat(cos(a + uT * .55 + 2.)), 22.);
  vec3 gold = vec3(.86, .55, .16) * (.62 + .5 * s) + vec3(1., .74, .32) * run * .9;
  vec3 c = mix(stone, gold, vein) + GOLD * bump * run * .5 * (1. - vein);
  vec4 aura = light(GOLD * run * exp(-abs(t.y - 1.3) * 22.) * .35);
  return over(solid(film(c * 1.1), t.z), aura * step(1.0, t.y));
}` };
