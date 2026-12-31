import type { FxScene } from "../engine";
import { FRAME, TOOLS } from "./elementGlsl";
import { mercury } from "./elementSims";

export const MERCURY: FxScene = { ...FRAME, sim: mercury, paint: `${TOOLS}
// weiche softboxen, sonst flecken in den wellen
float soft(vec3 r){ return .34 + .30 * smoothstep(0., .9, r.y) + 1.1 * smoothstep(.12, .62, r.y) * smoothstep(1., .60, r.y) * smoothstep(-.95, -.35, r.x) * smoothstep(.65, -.15, r.x) + .7 * smoothstep(.45, .85, r.x) * smoothstep(-.6, .1, r.y); }
float slot(int i){ return uData[i / 4][i % 4]; }
// höhe und gefälle zwischen den stützpunkten
vec2 wave(float a){ float f = fract(a / TAU + 1.) * 40.; int i = int(floor(f)); f = fract(f);
  float A = slot((i + 39) % 40), B = slot(i), C = slot((i + 1) % 40), D = slot((i + 2) % 40), b = C - A, c = 2. * A - 5. * B + 4. * C - D, d = 3. * (B - C) + D - A;
  return vec2(B + .5 * f * (b + f * (c + f * d)), .5 * (b + f * (2. * c + 3. * f * d)) * 40. / TAU); }
vec4 paint(vec2 p){
  float r = length(p); if (r < .80 || r > 1.6) return vec4(0);
  vec2 d = p / r, h = wave(atan(p.y, p.x)); float W = (.052 + h.x) * .5, mid_ = .984 + W, k = 20.;
  float q = abs(r - mid_) - W, e = exp(-k * q), sum = e, wide_ = e * W; vec2 g = normalize(d * sign(r - mid_) - vec2(-d.y, d.x) * h.y * step(mid_, r) / r) * e;
  for (int i = 0; i < 16; i++) { vec3 b = uData[10 + i].xyz; vec2 v = p - b.xy; float l = length(v); if (l > b.z + .20) continue; e = exp(-k * (l - b.z)); sum += e; wide_ += e * b.z; g += v / max(l, 1e-3) * e; }
  q = -log(sum) / k; W = wide_ / sum; g /= sum;
  float shade = max(sink(p, r, .985, .10) * .5, smoothstep(.09, .0, length(p + SUN * .02) > r ? q : q + .02) * mix(.24, .45, uDark)) * smoothstep(1.6, 1.5, r), a = sat(.5 - q * uPx * .9);
  if (a <= 0.) return solid(vec3(0), shade);
  float u = sat(-q / max(W * 1.3, .02)), t = 1. - u, z = sqrt(max(1. - t * t, .02));
  float wob = noise(p * 4. + vec2(0., uT * .6)) - .5; vec3 n = normalize(vec3(g * t / z * .95 + vec2(wob, -wob) * .05, 1.));
  vec3 l = spin(mirror(n), .30 * sin(uT * .37)); l.y += .16 + .10 * l.x; float up = smoothstep(-.16, .14, l.y), s = soft(l), low = sat(-l.y);
  vec3 vivid = max(mix(vec3(lum(uAcc)), uAcc, 1.5), uAcc * .4), floor_ = mix(vec3(.020, .023, .030), mix(vivid, vec3(.86, .90, .96), .42) * .66, smoothstep(.10, .85, low));
  vec3 c = mix(floor_ + vec3(.75, .80, .88) * (pow(low, 5.) * .6 + smoothstep(.30, .40, low) * smoothstep(.58, .44, low) * .28), vec3(.93, .96, 1.) * s * 1.05, up) + vivid * exp(-pow((l.y - .02) / .09, 2.)) * .30;
  c += vec3(1.7) * smoothstep(.985, .997, dot(n, normalize(vec3(-.40, .54, .74)))); c *= .52 + .48 * smoothstep(.0, .16, u);
  return over(solid(film(c), a), solid(vec3(0), shade));
}` };
