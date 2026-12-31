import type { FxScene } from "../engine";
import { drift } from "../banners/bannerSims";

// uParams: geviert, grundlinie, versalhöhe, zweite farbe gepackt; uSeed 1 = eigene farben
const HEAD = `
// feste stufe, sonst gibt es striche an jedem sprung
vec4 T(vec2 p){ return textureLod(uTex, p / vec2(uRes.x / uRes.y, 1.) * .5 + .5, max(0., log2(float(textureSize(uTex, 0).y) / uRes.y))); }
float em(){ return uParams.x; }
// 0 bei listengröße, 1 bei großen namen
float big(){ return smoothstep(26., 60., em() * uPx); }
float dist(vec4 t){ return t.g * .12 - (1. - t.b) * .6; }
float S(vec2 p){ return dist(T(p)); }
// 0 grundlinie, 1 oberkante der großbuchstaben
float rise(vec2 q){ return (q.y + uParams.y) / uParams.z; }
float half_(){ return uRes.x / uRes.y / em(); }
vec3 two(){ float c = uParams.w; return vec3(floor(c / 65536.), mod(floor(c / 256.), 256.), mod(c, 256.)) / 255.; }
vec3 ramp(vec2 q){ return mix(uAcc, two(), smoothstep(-.8, .8, q.x / half_())); }
vec3 vivid(vec3 c, float k){ c = max(mix(vec3(lum(c)), c, k), 0.); return c / max(.001, max(c.r, max(c.g, c.b))); }
// runde wölbung aus dem abstand, w = halbe strichbreite
vec3 form(vec2 p, float w, float k){ float e = max(em() * .032, .8 / uPx); vec2 g = vec2(S(p + vec2(e, 0)) - S(p - vec2(e, 0)), S(p + vec2(0, e)) - S(p - vec2(0, e))) * em() / (2. * e);
  g *= (1. - sat(S(p) / w)) * k; float l = dot(g, g); if (l > .96) g *= sqrt(.96 / l); return vec3(-g, sqrt(1. - min(l, .96))); }
// durchlauf 0 bis 1 in len sekunden, dann pause; im standbild auf einem drittel
float every(float s, float len){ return fract((uT - 2.7 + .34 * len) / s) * s / len; }
float star(vec2 d, float s){ d = abs(d) / s; float g = sat(1. - sqrt(d.x) - sqrt(d.y)); return g * g * 2.2 + .8 * exp(-dot(d, d) * 40.); }
// zapfen und tropfen: x zur mitte, y halbe breite, z wie weit unten
vec3 hang(vec2 q, float cell, float len, float w){ float id = floor(q.x / cell), r = h1(id + 3.), cx = (id + .5 + (h1(id) - .5) * .5) * cell, d = -S(vec2(cx, q.y) * em()), L = len * (.35 + .65 * r);
  if (d < 0. || d > L || rise(q) > .03 || S(vec2(cx, q.y + d + .03) * em()) < 0.) return vec3(9., 0., r); return vec3(q.x - cx, w * sqrt(1. - d / L) * (.7 + .5 * r), d / L); }
`;

export const nameScene = (paint: string, more: Partial<FxScene> = {}): FxScene => ({ extent: 1, sim: drift, minScale: 2, paint: HEAD + paint, ...more });
