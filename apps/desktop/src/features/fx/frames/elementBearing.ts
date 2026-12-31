import type { FxScene } from "../engine";
import { FRAME, TOOLS } from "./elementGlsl";
import { bearing } from "./elementSims";

export const BEARING: FxScene = { ...FRAME, sim: bearing, paint: `${TOOLS}
const float TRACK = 1.205, BALL = .124, IN = 1.052, OUT = 1.358, END = 1.478;
vec3 steel(float s){ return film(vec3(.86, .90, .97) * s); }
vec3 vivid(){ vec3 c = uAcc; return max(mix(vec3(lum(c)), c, 1.35), c * .5); }
float fans(float a, float sway){ return pow(abs(cos(a - 2.15 + sway)), 18.) + .6 * pow(abs(cos(a - .5 - sway * .6)), 34.) + .35 * pow(abs(cos(a + 1.0 + sway)), 60.); }
vec4 paint(vec2 p){
  float r = length(p); if (r < .80 || r > 1.6) return vec4(0);
  vec2 d = p / r; float a = atan(p.y, p.x), px = 1. / uPx; vec4 c = solid(vec3(0), max(sink(p, r, .985, .13) * .62, r > 1.4 ? drop(p, END) : 0.));
  if (r < .97) return c;
  float sway = .35 * sin(uT * .3), fan = fans(a, sway), key = dot(d, SUN); vec3 pure = vivid();
  if (r > IN - .01 && r < OUT + .01) {
    // eloxierte rinne, tief und farbig
    float x = (r - TRACK) / .153; vec3 n = normalize(vec3(-d * x * 1.15, 1.)); float dark = 9.; vec2 near = vec2(9., 0.);
    for (int i = 0; i < 18; i++) { vec2 v = p - uData[i].xy * TRACK; float q = dot(v, v); if (q < near.x) near = vec2(q, float(i)); v += SUN * .050; dark = min(dark, dot(v, v)); }
    float s = room(spin(mirror(n), sway)), bed = smoothstep(1.02, .45, abs(x)), glint = exp(-pow((x - .30 * key) / .16, 2.));
    vec3 g = pure * pure * .07 + pure * pure * (.10 + .42 * s * bed) + pure * fan * .62 * (.4 + .6 * bed) + mix(pure, vec3(1), .5) * glint * fan * .95 + pure * .10 * bed;
    g *= 1. - .92 * exp(-pow(dark / (BALL * BALL * .95), 1.5)); g *= .38 + .62 * smoothstep(1., .74, abs(x));
    c = over(solid(film(g * 1.1), ring(r, IN - .005, OUT + .005)), c);
    vec4 b = uData[int(near.y)]; vec2 v = (p - b.xy * TRACK) / BALL; float q = dot(v, v);
    if (q < 1.25) { vec3 m = vec3(v, sqrt(max(0., 1. - q))), l = mirror(m); float side = smoothstep(.86, .98, abs(dot(l.xy, vec2(-d.y, d.x)))), low = smoothstep(-.02, -.30, l.y), deck = smoothstep(-.35, -.96, l.y);
      float s = room(spin(l, .16 * sin(b.z))); vec3 k = mix(steel(s * 1.22 + .04), steel(.10 + .55 * deck * (.4 + fan)) * mix(vec3(1), pure, .45), low);
      k *= (1. - side * .7) * (.30 + .70 * smoothstep(1.02, .70, q)); k += pure * .60 * pow(q, 5.) * smoothstep(.2, -.8, dot(v, SUN)) + vec3(1.2) * smoothstep(.20, .07, length(v - SUN * .42)) + vec3(.22) * smoothstep(.55, .25, length(v - SUN * .36));
      c = over(solid(k, sat((1. - sqrt(q)) * BALL * uPx + .5)), c); }
  }
  float thin = ring(r, .985, IN); if (thin > 0.) { float x = (r - 1.018) / .034; vec3 n = normalize(vec3(d * x * 1.1, .8)); c = over(solid(steel(room(spin(mirror(n), sway * .5)) * .95 + .06 + .5 * fan), thin), c); }
  float on = ring(r, OUT, END); if (on > 0.) {
    float w = .020, t = min(r - OUT, END - r), way = r - OUT < END - r ? -1. : 1., turned = noise(vec2(r * uPx * .8, a * 1.5));
    vec3 s = vec3(.055, .060, .072) * (1. + .5 * turned) + vec3(.80, .86, .95) * fan * .62 * (.75 + .35 * turned);
    float line = ring(r, 1.405, 1.424); s = mix(s, pure * (.75 + 1.1 * fan), line); s *= 1. - .6 * exp(-abs(r - 1.4145) * 70.) * (1. - line);
    if (t < w) s = steel(room(spin(mirror(normalize(vec3(d * way * .95, .8))), sway * .5)) * 1.15 + .10);
    c = over(solid(film(s * 1.1), on), c); }
  return c;
}` };
