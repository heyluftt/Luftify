import type { FxScene } from "../engine";
import { drift, petals, spheres } from "./bannerSims";

export const PETALS: FxScene = { extent: 1, sim: petals, paint: `
// ein kirschblütenblatt, schräg im raum: v im blatt, tilt um die lange achse
vec4 petal(vec2 v, float s, float tilt, float seed, float blur){
  float face = cos(tilt), sq = max(.34, abs(face)); v.y /= sq; float cup = .30 * sin(tilt) * sign(face); v.y += cup * (v.x * v.x - .25); float x = v.x; if (abs(x) > 1.2 || abs(v.y) > 1.1) return vec4(0);
  float t = sat((x + 1.) * .5), w = .74 * pow(t, .62) * pow(1. - t * t * t, .42) * 1.10; float notch = .20 * exp(-pow(v.y / .15, 2.)), lip = .03 * sin(v.y * 9. + seed); float e = max(abs(v.y) - w, x - .94 + notch + lip); e = max(e, -x - 1.); float aa = max(blur, 1.3 / (uPx * s)); float a = 1. - smoothstep(-aa, aa * .5, e); if (a <= 0.) return vec4(0);
  vec3 pale = mix(vec3(1., .90, .93), uAcc, .10), blush = mix(vec3(1., .55, .69), uAcc, .30), deep = mix(vec3(.84, .20, .42), uAcc, .30); vec3 k = mix(blush, pale, smoothstep(-.35, .75, x)); k = mix(k, deep, smoothstep(-.35, -1., x) * .85); k = mix(k, blush, smoothstep(.20, 0., -e) * .30);
  vec3 n = normalize(vec3(cup * x * 1.7 + (x - .1) * .28, v.y * .95 * sign(face) + sin(tilt) * .55, .30 + abs(face))); float l = dot(n, normalize(vec3(-.38, .72, .58))); float thru = sat(-l * .8 + .25) * (1. - .5 * abs(face)); k *= .60 + .52 * sat(l * .8 + .35); k += blush * thru * .42;
  float fan = v.y / max(w, .05), vein = pow(.5 + .5 * cos(fan * 15.), 7.) * smoothstep(.9, -.2, abs(fan)) * smoothstep(.95, .2, x); k *= 1. - vein * .085 * smoothstep(.14, .05, blur); k += pale * pow(sat(dot(reflect(vec3(0, 0, -1), n), normalize(vec3(-.4, .75, .55)))), 18.) * .22; k = mix(k, pale * 1.03, smoothstep(.07, .0, -e) * .35 * smoothstep(.12, .05, blur));
  return solid(sat(k), a); }
vec4 paint(vec2 p){
  vec4 c = vec4(0); float A = uRes.x / uRes.y; vec3 glow = mix(uAcc, vec3(1., .80, .84), .5); c = light(glow * .20 * exp(-length((p - vec2(-A * .7, 1.2)) * vec2(.5, .8)) * 1.2));
  for (float i = 0.; i < 26.; i++) { float z = h1(i + 4.); vec2 at = vec2(mod(h1(i) * 2.4 * A + uT * mix(.05, .11, z), 2.4 * A) - 1.2 * A, mod(h1(i + 9.) * 2.3 - uT * mix(.07, .14, z), 2.3) - 1.15); at.x += .06 * sin(uT * .8 + i); vec2 v = rot(uT * (.3 + z * .5) + i * 2.) * (p - at); float s = mix(.022, .046, z); if (dot(v, v) > s * s * 2.) continue; vec4 k = petal(v / s, s, uT * (.8 + z) + i, i, .16); c = over(k * .72, c); }
  for (int i = 0; i < 20; i++) { vec4 d = uData[19 - i]; float far = float((19 - i) % 5) / 4., s = mix(.27, .10, sqrt(far)), blur = far < .1 ? .15 : .035; vec2 v = p - d.xy; if (dot(v, v) > s * s * 2.2) continue; vec4 k = petal(rot(d.z) * v / s, s, d.w, float(i), blur); c = over(k * mix(.95, .86, far), c); }
  return c;
}` };

export const SMOKE: FxScene = { extent: 1, maxScale: .6, fps: 30, sim: drift, paint: `
vec3 stir;
float puff(vec3 q, float fine){ float A = uRes.x / uRes.y; vec3 g = q * vec3(1.55, 1.85, 1.5) + vec3(-uT * .10, -uT * .13, uT * .05); g += stir; float w = noise(g * .75 + 4.); g += vec3(w, -w, w) * .9; float n = noise(g) * .56 + (1. - abs(noise(g * 2.15 + 3.) * 2. - 1.)) * .25; if (fine > .5) n += (1. - abs(noise(g * 4.6 + 1.) * 2. - 1.)) * .125 + noise(g * 9.7) * .05; else n += .09;
  float up = q.y + 1. - .55 * noise(vec2(q.x * .8 - uT * .05, 3.)) - .40 * exp(-pow((abs(q.x) - A * .62) / .75, 2.)); return n - .455 - .40 * max(up - .05, 0.) - .05 * q.z; }
vec4 paint(vec2 p){
  vec2 m = p - uData[0].xy; stir = uData[0].z * exp(-dot(m, m) * 3.) * vec3(-m.y, m.x, .2) * 1.6; vec4 sum = vec4(0); float shake = h2(gl_FragCoord.xy); vec3 one = uAcc, two = kin(uAcc, .85), L = normalize(vec3(-.45, .85, -.35));
  for (float i = 0.; i < 18.; i++) { if (sum.a > .97) break; float z = (i + shake * .55) / 18.; vec3 q = vec3(p * (1. + z * .35), z * 1.25); float d = puff(q, 1.); if (d <= 0.) continue; float ahead = puff(q + L * .17, 0.), l = exp(-max(ahead, 0.) * 5.5), side = smoothstep(.36, .64, noise(vec3(q.x * .55 + 7., q.y * .6 - uT * .03, q.z + uT * .03))); vec3 hue = mix(one, two, side); vec3 k = mix(hue * hue * .30 + hue * .06, mix(hue, vec3(1.), .42) * 1.06, l); k += hue * exp(-d * 16.) * l * .30; float a = 1. - exp(-d * 1.85); sum += vec4(k * a, a) * (1. - sum.a); }
  return vec4(min(sum.rgb * 1.06, vec3(sum.a)), sum.a);
}` };

export const SPHERES: FxScene = { extent: 1, sim: spheres, paint: `
vec3 tone(float n){ float k = h1(n + 3.); return k < .34 ? uAcc : k < .58 ? kin(uAcc, .8) : k < .78 ? kin(uAcc, 1.5) : mix(vec3(1., .66, .28), uAcc, .15); }
vec4 paint(vec2 p){
  vec4 c = vec4(0); vec3 floor_ = vec3(0); float dark = 0.;
  for (int i = 0; i < 11; i++) { vec4 d = uData[i]; float h = max(0., d.y + 1. - d.z); vec2 v = p - vec2(d.x + d.z * .30, -1.0); dark = max(dark, exp(-pow((p.x - d.x) / (d.z * (.85 + h)), 2.)) * exp(-max(0., p.y + 1.) * 16.) * .55 / (1. + h * 5.)); floor_ += tone(d.w) * exp(-pow(v.x / (d.z * (.42 + h)), 2.)) * exp(-abs(v.y) * 8.) * .75 / (1. + h * 4.); }
  for (int i = 0; i < 11; i++) { vec4 d = uData[i]; vec2 v = (p - d.xy) / d.z; float r = length(v); if (r > 1.05) continue; vec3 n = vec3(v, sqrt(max(0., 1. - r * r))), hue = tone(d.w), other = kin(hue, .7); float fres = pow(1. - n.z, 3.), roll = d.x / d.z;
    // band im glas, gedreht mit der kugel
    vec3 e = refract(vec3(0, 0, -1), n, .66); vec3 k = mix(hue * .10, hue * .55, smoothstep(.7, -.9, v.y + v.x * .35)); float gain = 0.; vec3 inside = vec3(0); for (float j = 0.; j < 9.; j++) { vec3 q = n * .97 + e * (.12 + j * .19); if (dot(q, q) > .95) continue; q.xy = rot(roll + d.w) * q.xy; q.yz = rot(d.w * 1.7) * q.yz; q.xz = rot(q.y * 2.4) * q.xz; float w = exp(-pow(q.x / .11, 2.)) * smoothstep(.72, .50, length(q)) , w2 = exp(-pow((q.z - .05) / .07, 2.)) * smoothstep(.66, .42, length(q)); float shade = .55 + .75 * sat(.5 + q.y); inside += (mix(other * other, other, .5) * w * 1.1 + mix(hue, vec3(1.), .62) * w2) * shade * (1. - gain); gain = min(1., gain + (w + w2) * .55); }
    k = mix(k, inside * .92, sat(gain) * .92); vec2 hot = v - vec2(.36, -.50); k += mix(hue, vec3(1.), .55) * exp(-dot(hot, hot) * 7.5) * .80 + hue * exp(-pow((r - .84) / .10, 2.)) * smoothstep(.2, -.9, v.y) * .55; vec3 rr = mirror(n); k += studio(rr) * (.045 + fres * .85); vec2 win = (n.xy - vec2(-.40, .52)); win = rot(.65) * win; float pane = smoothstep(.17, .145, abs(win.x)) * smoothstep(.115, .09, abs(win.y)) * (1. - .75 * smoothstep(.016, .008, abs(win.x))); k += pane * .92; k *= 1. - .45 * smoothstep(.90, 1., r) * smoothstep(-.4, .6, v.y);
    float a = 1. - smoothstep(1. - 1.6 / (uPx * d.z), 1. + .3 / (uPx * d.z), r); c = over(solid(film(k * 1.10), a * mix(.90, .99, max(fres, sat(gain)))), c); }
  return over(c, over(light(floor_), solid(vec3(0.), dark)));
}` };

export const SILK: FxScene = { extent: 1, sim: drift, paint: `
float fold(float x){ x = fract(x); return pow(sin(x * PI), 1.4); }
float cloth(vec2 p){ float t = uT * .055; vec2 q = rot(-.52) * p; float bend = .42 * sin(q.x * .85 + t * 2.1) + .20 * sin(q.x * 1.9 - t * 2.9 + 1.); float y = q.y + bend, fan = 1. + .22 * sin(q.x * .55 + 1. + t); float n = noise(vec2(q.x * .55 + t, y * 1.3)); float h = fold(y * 1.15 * fan + t * .7 + n * .55) * (.26 + .34 * n) + fold(y * 1.9 * fan - t + n * 1.7 + q.x * .34) * .22 * smoothstep(.25, .8, noise(vec2(q.x * .7 + 5., y * .9 + t))) + sin(y * 7. + q.x * 1.7 + n * 7.) * .012;
  vec2 v = p - uData[0].xy; float d = dot(v, v); return h - uData[0].z * .20 * exp(-d * 5.) + uData[0].z * .022 * sin(sqrt(d) * 16. - uT * 5.) * exp(-d * 2.6); }
vec4 paint(vec2 p){
  float e = .010, h = cloth(p); vec2 g = vec2(cloth(p + vec2(e, 0)) - h, cloth(p + vec2(0, e)) - h) / e; vec3 n = normalize(vec3(-g * .60, 1.)), L = normalize(vec3(-.35, .72, .60)), H = normalize(L + vec3(0, 0, 1)); vec2 along = rot(.52) * vec2(1., 0.); float dif = sat(dot(n, L) * .75 + .22), th = dot(n, vec3(along, 0.)), sheen = pow(sqrt(sat(1. - th * th)), 9.) * pow(sat(dot(n, H)), 6.);
  vec3 deep = uAcc * uAcc * .10, mid = mix(uAcc, uAcc * uAcc, .45) * .82, glow = mix(uAcc, vec3(1.), .56); vec3 c = mix(deep, mid, smoothstep(.10, .95, dif)); c += turn(uAcc, -.45) * pow(1. - n.z, 2.) * .26; c += glow * sheen * .40 + mix(uAcc, vec3(1.), .7) * pow(sat(dot(n, H)), 40.) * .12; c *= .56 + .62 * smoothstep(.0, .55, h); vec2 w = rot(-.52) * p * uPx; float fine = smoothstep(55., 150., uPx); c *= 1. + fine * .035 * sin(w.x * 1.5) * sin(w.y * 1.5);
  return solid(film(c * 1.18), .96);
}` };
