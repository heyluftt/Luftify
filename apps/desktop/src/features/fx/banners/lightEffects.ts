import type { FxScene } from "../engine";
import { drift } from "./bannerSims";

export const STARS: FxScene = { extent: 1, sim: drift, paint: `
vec4 paint(vec2 p){
  float A = uRes.x / uRes.y, zoom = clamp(95. / uPx, 1., 2.1); vec2 lean = uData[1].xy * vec2(.10, .07); vec3 c = vec3(0); p /= zoom; A /= zoom; float px = uPx * zoom;
  for (float l = 0.; l < 3.; l++) { float s = 13. - l * 4.2; vec2 g = (rot(l * .7) * (p + lean * (1. + l * 1.5)) + vec2(uT * .005 * (l + 1.), l * 3.7)) * s, id = floor(g); float m = pow(h2(id + 3.), 5.), r0 = mix(.0026, .0088, m) * (1. + l * .25), r = max(r0, .7 / px), d = length(fract(g) - .5 - (h22(id + 9.) - .5) * .7) / s;
    vec3 hue = mix(vec3(.80, .89, 1.), mix(vec3(1., .82, .62), uAcc, step(.6, h2(id + 7.))), step(.62, h2(id + 6.))); c += hue * step(.62, h2(id + l * 31.)) * (.30 + .95 * m) * (.70 + .30 * sin(uT * (.9 + 2. * h2(id + 5.)) + h2(id) * 40.)) * min(1., r0 / r * 2.2) * (exp(-d * d / (r * r)) + m * .0034 / (d + .012)); }
  for (float i = 0.; i < 6.; i++) { vec2 v = p - vec2((h1(i + 2.) * 2. - 1.) * A * .94, h1(i + 8.) * 1.8 - .9) + lean * (3. + i); float r = length(v), b = .30 + .70 * pow(.5 + .5 * sin(uT * (.45 + h1(i) * .5) + i * 2.), 2.); vec2 d = rot(.35) * v; float w = max(.0016, .55 / px); c += mix(uAcc, vec3(1.), .72) * b * (exp(-r * r / .00016) * 1.3 + (exp(-abs(d.x) / w) * exp(-abs(d.y) * 13.) + exp(-abs(d.y) / w) * exp(-abs(d.x) * 13.)) * .6 + .0042 / (r + .016)); }
  // sternschnuppen: kopf, glühende spur, funken
  for (float i = 0.; i < 3.; i++) { float k = uT / (5.2 + i * 2.3) + i * .37 + .12, id = floor(k) + i * 40., f = fract(k) * (3.4 + i * .5); if (f > 1.6) continue; vec2 dir = normalize(vec2(-1., -.30 - .28 * h1(id))), from = vec2(A * mix(.1, 1.15, h1(id + 4.)), mix(.45, 1.1, h1(id + 5.))); float go = 1. - pow(1. - min(f, 1.), 1.7); vec2 v = p - from - dir * go * A * 1.35; float ahead = dot(v, -dir), along = max(ahead, 0.), side = dot(v, vec2(-dir.y, dir.x)), fade = smoothstep(1.55, .7, f) * smoothstep(0., .08, f), len = .30 + go * 1.0;
    float w = .0045 + .010 * sat(1. - along / len) + .4 / px, tail = step(0., ahead) * exp(-along / len * 3.2) * exp(-pow(side / w, 2.)); vec3 hue = mix(mix(vec3(1.), vec3(.62, 1., .86), sat(along * 7.)), mix(uAcc, vec3(1., .62, .34), .35), sat(along / len * 1.4)); c += hue * tail * fade * 1.5 + mix(uAcc, vec3(1.), .5) * step(0., ahead) * exp(-along / len * 4.) * exp(-abs(side) * 30.) * fade * .20; float r = length(v); c += vec3(1., .98, .92) * (exp(-r * r / .00030) * 1.6 + .0048 / (r + .02)) * fade; }
  return light(c * 1.1);
}` };

export const DUST: FxScene = { extent: 1, sim: drift, paint: `
vec4 paint(vec2 p){
  float A = uRes.x / uRes.y, zoom = clamp(95. / uPx, 1., 2.1); vec2 src = vec2(-A * .80 + uData[1].x * .25, 1.7), v = p - src; float ang = atan(v.x, -v.y), d = length(v); vec3 warm = mix(vec3(1., .82, .56), uAcc, .48);
  float rays = 0.; for (float i = 0.; i < 3.; i++) rays += noise(vec2(ang * (4.5 + i * 6.) + i * 7. + uT * .04 * (i + 1.), uT * (.07 + i * .03))) / (1.4 + i); rays = smoothstep(.42, 1.20, rays); float haze = fbm(vec3(p * vec2(1.1, 1.9) - vec2(uT * .05, uT * .02), uT * .06));
  float reach = exp(-d * .48); vec3 c = warm * rays * (.20 + 1.35 * haze) * reach * 1.35 + warm * reach * reach * .16; p /= zoom;
  for (float l = 0.; l < 4.; l++) { float s = 7.2 - l * 1.75; vec2 flow = vec2(uT * (.030 + l * .016), uT * .016 * sin(l * 2. + 1.)) + .09 * vec2(noise(vec2(uT * .25 + l, p.y * 1.5)), noise(vec2(p.x * 1.5, uT * .22 + l * 3.))); vec2 g = (p + flow - uData[1].xy * .05 * (l + 1.)) * s + l * 11.3, id = floor(g);
    for (float k = 0.; k < 2.; k++) { vec2 n = id + k * 57., at = .5 + (h22(n) - .5) * .52 + .10 * vec2(sin(uT * .6 + h2(n) * 9.), cos(uT * .5 + h2(n) * 7.)); vec2 w = (fract(g) - at) / s; float big = pow(h2(n + 2.), 4.), r = max(mix(.0042, .052, big * l / 3. + big * .12), .9 / (uPx * zoom)); float e = length(w) / r, turn_ = pow(.5 + .5 * sin(uT * (.8 + h2(n + 4.) * 1.7) + h2(n) * 30.), 4.);
      float disc_ = smoothstep(1.12, .78, e) * (.55 + .45 * smoothstep(.4, .95, e)), soft = min(1., .0085 / r + .10); vec3 hue = mix(warm, mix(vec3(1.), uAcc, .25 * h2(n + 8.)), .45); c += hue * (disc_ * soft + exp(-e * e * .35) * soft * .16) * (.16 + .84 * turn_) * step(.50, h2(n + 6.)) * (.20 + 2.6 * rays * reach + reach * .55); } }
  return light(c);
}` };

export const RIBBONS: FxScene = { extent: 1, sim: drift, paint: `
vec4 paint(vec2 p){
  float A = uRes.x / uRes.y, t = uT * .16; vec2 q = vec2(p.x / max(A, 1.) * 3., p.y) + uData[1].xy * vec2(.05, .04); vec3 c = vec3(0); float aa = 1.1 / uPx;
  for (float b = 0.; b < 3.; b++) { float s = b * 7.3, slow = t * (1. + b * .22); float mid = (b - 1.) * .24 + .34 * sin(q.x * (.78 + b * .13) + slow * 1.9 + s) + .15 * sin(q.x * 1.73 - slow * 2.3 + s * 2.); float twist = q.x * (.92 + b * .17) - slow * 1.6 + s * 1.7 + .55 * sin(q.x * .8 + slow + s); float open = .30 + .05 * b;
    vec3 near = b < .5 ? mix(uAcc, vec3(1.), .12) : kin(uAcc, b * .42), far = kin(uAcc, 1.05 - b * .3); vec2 m = p - uData[0].xy; float push = uData[0].z * exp(-dot(m, m) * 5.) * .10;
    for (float i = 0.; i < 15.; i++) { float u = i / 14. * 2. - 1.; float ph = twist + u * .85, y = mid + open * u * cos(ph) + .035 * sin(q.x * 3.1 + u * 3. + slow * 4.) + push * sign(u + .01), z = sin(ph) * .5 + .5; float e = abs(p.y - y) / sqrt(1. + .20 * abs(sin(q.x + s))); float w0 = mix(.0030, .0082, z), w = w0 + aa * .55, thin = min(1., w0 / w * 1.7); vec3 hue = mix(far, near, z); float flow = .35 + .65 * pow(.5 + .5 * sin(q.x * 1.6 - uT * (.7 + b * .2) + i * .45 + s), 2.);
      c += mix(hue, vec3(1.), .40 * z * flow) * exp(-pow(e / w, 2.)) * thin * mix(.18, .80, z) * flow + hue * exp(-e * 34.) * .050 * (.3 + z) * flow; }
    float body = abs(cos(twist)) * open + .02; c += near * exp(-pow((p.y - mid) / (body + .10), 2.)) * .085; }
  return light(c * 1.05);
}` };

export const AURORA: FxScene = { extent: 1, fps: 40, sim: drift, paint: `
vec4 paint(vec2 p){
  float A = uRes.x / uRes.y, x0 = p.x * min(1., 3.4 / A) + uData[1].x * .08; vec3 c = vec3(0), hem = mix(uAcc, vec3(.55, 1., .85), .18), high = kin(uAcc, 1.05);
  for (float i = 0.; i < 3.; i++) { float s = i * 5.3 + 1.7, near = 1. - i * .24, x = x0 * (.80 + i * .28) + s, t = uT * (.050 - i * .008);
    // der vorhang läuft in falten, die seine strahlen zusammenschieben
    float wave = noise(vec2(x * .55 + t, t * 1.4 + s)) - .5, fold = noise(vec2(x * 1.5 - t * 1.6, s + t * 2.)) - .5; float y0 = -.62 + i * .36 + wave * .95 + fold * .26, e = p.y - y0; if (e < -.12) continue; float along = x + fold * 1.15 + wave * .5;
    float ray = .26 + .80 * pow(noise(vec2(along * 7. + t * 3., t * 4. + s)), 1.6) + .55 * pow(noise(vec2(along * 23. - t * 5., s + t * 7.)), 2.2) + .26 * pow(noise(vec2(along * 61., s - t * 9.)), 2.); float show = smoothstep(.24, .66, noise(vec2(x * .62 - t * 1.3, s * 2. + t))); float tall = mix(.24, .78, noise(vec2(along * 1.9 + 3., t * 3. + s))) * (.8 + .4 * near);
    float k = max(e, 0.) / tall, v = smoothstep(-.055, .035, e) * exp(-k * 1.55) * ray * show * near; vec3 hue = mix(hem, uAcc, smoothstep(.05, .5, k)); hue = mix(hue, high, smoothstep(.45, 1.7, k)); c += hue * v * .98 + mix(hem, vec3(1.), .45) * exp(-pow((e - .012) / .030, 2.)) * ray * show * near * .30; c += hue * exp(-abs(e) * 5.5) * show * near * .055; }
  c = c / (1. + lum(c) * .28); vec2 g = p * 11., id = floor(g); float m = pow(h2(id + 8.), 6.), d = length(fract(g) - .5 - (h22(id) - .5) * .6) / 11., r = max(mix(.002, .006, m), .6 / uPx); c += step(.80, h2(id + 2.)) * (.35 + m) * exp(-d * d / (r * r)) * (.6 + .4 * sin(uT * 1.6 + h2(id) * 20.)) * smoothstep(-.6, .4, p.y);
  return light(c * 1.22);
}` };

export const BOKEH: FxScene = { extent: 1, sim: drift, paint: `
vec4 paint(vec2 p){
  float A = uRes.x / uRes.y, W = A + .5; vec3 c = vec3(0);
  for (float i = 0.; i < 46.; i++) { float z = pow(h1(i + 1.7), 2.1), r = mix(.045, .40, z), way = h1(i + 5.) > .5 ? 1. : -1.; vec2 at = vec2(mod(h1(i) * 2. * W + uT * mix(.010, .050, z) * way, 2. * W) - W, (h1(i + 3.) * 2. - 1.) * mix(.62, 1.05, z) - .22 * (1. - z) + .07 * sin(uT * (.16 + .2 * h1(i + 7.)) + i)); at -= uData[1].xy * r * 1.3; vec2 v = p - at; if (dot(v, v) > r * r * 2.4) continue;
    // am rand vom bild wird aus dem kreis eine mandel
    vec2 off = at / vec2(A, 1.); vec2 cat = v + off * r * .42; float edge = max(length(v), length(cat) * .93) / r; float a = atan(v.y, v.x) + .25, blade = cos(PI / 9.) / cos(mod(a + 40. * TAU, TAU / 9.) - PI / 9.); edge *= mix(1., 1. / blade, .16); float soft = max(1.5 / (uPx * r), mix(.07, .30, z)); float in_ = smoothstep(1. + soft * .5, 1. - soft, edge); float rim = smoothstep(.45, 1., edge);
    float pulse = .62 + .38 * sin(uT * (.25 + .45 * h1(i + 11.)) + i * 2.4); float pick = h1(i + 21.); vec3 hue = pick < .40 ? uAcc : pick < .60 ? kin(uAcc, .55) : pick < .74 ? kin(uAcc, 1.1) : vec3(1., .62, .26); hue = pow(hue, vec3(1.5)); hue = mix(hue, vec3(1.), .26 * (1. - z)); float spot = .90 + .16 * noise(v / r * 5. + i * 9.);
    vec3 fringe = mix(vec3(1.), vec3(1.12, .92, 1.10), rim * (edge > .9 ? 1. : 0.)); c += hue * fringe * in_ * (.62 + .34 * rim) * spot * pulse * mix(1.35, .30, sqrt(z)); c += hue * exp(-dot(v, v) / (r * r) * .9) * .10 * pulse; }
  float base = fbm(vec2(p.x * .7 + uT * .02, p.y * 1.1)); c += mix(uAcc, vec3(1., .66, .4), .4) * base * .10 * smoothstep(1.1, -1., p.y); return light(c * 1.02);
}` };
