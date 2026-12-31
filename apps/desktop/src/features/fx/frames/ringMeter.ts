import type { FxScene } from "../engine";
import { FRAME, RING_KIT } from "./ringBase";
import { equalizer } from "./ringMusic";

export const EQUALIZER: FxScene = { ...FRAME, sim: equalizer, paint: `${RING_KIT}
const float COLS = 32., CELLS = 7., LOW = 1.085, TALL = .061;
float slot(int i){ return uData[i / 4][i % 4]; }
vec3 lamp(float k){ vec3 pure = rich(uAcc), c = mix(pure, kin(pure, .95), smoothstep(.2, .8, k)); return mix(c, vec3(1., .95, .92), smoothstep(.72, .95, k) * .55); }
vec4 paint(vec2 p){
  float r = length(p); if (r < .84 || r > 1.6) return vec4(0);
  float kick = slot(64), fine = smoothstep(42., 70., uPx), f = atan(p.x, -p.y) / TAU * COLS, i = floor(f + .5), way = i / COLS * TAU; int id = int(mod(i, COLS));
  vec2 out_ = vec2(sin(way), -cos(way)), l = vec2(dot(p, out_), dot(p, vec2(-out_.y, out_.x)));
  float level = slot(id) * CELLS, top = floor(slot(32 + id) * CELLS + .35), w = l.x * tan(PI / COLS), y = (l.x - LOW) / TALL, j = floor(y);
  float half_ = w - max(.017, .55 / uPx), plate = length(max(vec2(l.x - LOW - CELLS * TALL + .012, abs(l.y) - half_ + .02), 0.)) - .034;
  // aus bleibt nur rauchglas, die säulen machen die form
  float tall_ = LOW + (max(level, top + 1.) + .6) * TALL, thick = mix(mix(.07, .30, uDark), .86, smoothstep(tall_ + .10, tall_ - .04, l.x));
  vec4 back = solid(vec3(.016, .018, .026) + uAcc * .05 + vec3(.10) * smoothstep(.012, .0, abs(plate)) * sat(dot(out_, SUN.xy) + .4), edge(plate) * edge(1.0 - r) * thick);
  vec4 c = back;
  if (j >= 0. && j < CELLS) {
    vec2 b = vec2((fract(y) - .5) * TALL, l.y); vec2 box = vec2(TALL * .5 - .0085 * fine, half_ - .012);
    vec2 g = abs(b) - box + .010; float d = length(max(g, 0.)) + min(max(g.x, g.y), 0.) - .010; d = mix(abs(b.y) - box.y, d, fine);
    float on = max(sat(level - j), step(abs(j - top), .1) * step(.5, top) * .9), k = (j + .5) / CELLS; vec3 hue = lamp(k);
    float core = exp(-dot(b / box, b / box) * 1.1);
    vec3 off = hue * .11 + vec3(.05) * smoothstep(-.4, .9, b.x / box.x), lit = hue * (.82 + .35 * core) + vec3(1) * core * core * (.12 + .22 * kick); lit *= mix(.80 + .25 * kick, 1., fine);
    c = over(solid(mix(off, lit, on), edge(d) * mix(.45 * sat(thick * 1.6), 1., on)), c);
  }
  float end = LOW + level * TALL, far = length(vec2(max(l.x - end, 0.), max(abs(l.y) - half_, 0.))), glow = exp(-far * 13.) * smoothstep(.2, 2.5, level);
  vec3 air = step(1., r) * lamp(sat((l.x - LOW) / (CELLS * TALL))) * glow * (.20 + .22 * kick);
  c.rgb += air * c.a; c = over(c, light(air * smoothstep(1.6, 1.5, r)));
  float x = (r - 1.034) / .036; if (abs(x) < 1.) { vec3 n = vec3(p / r * x, sqrt(1. - x * x)); float s = studio(glance(n));
    vec3 ring = mix(vec3(.10, .11, .13), uAcc, .22) * s + mix(uAcc, vec3(1), .5) * kick * exp(-x * x * 3.) * 1.1; c = over(solid(film(ring), edge(1. - r) * edge(r - 1.07)), c); }
  float in_ = r < 1. ? exp((r - 1.) * 20.) * smoothstep(.84, .93, r) * kick * .55 : 0.;
  return over(c, over(light(mix(uAcc, vec3(1), .2) * in_), shed(r, 1., LOW + CELLS * TALL + .02, .35)));
}` };
