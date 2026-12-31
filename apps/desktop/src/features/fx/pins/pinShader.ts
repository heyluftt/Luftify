import { GLASS, OUTLINE } from "./pinMaps";

// gleiches licht wie in shade.ts
export const PIN = `
const float THICK = .07;
float lamp(vec3 r){ return smoothstep(.34, .62, r.y) * smoothstep(-.80, -.45, r.x) * smoothstep(.38, .10, r.x) + .55 * smoothstep(.50, .62, r.x) * smoothstep(.80, .70, r.x) * smoothstep(-.5, .0, r.y); }
float room(vec3 r){ float h = r.y - .25 * r.x; return (.20 + .62 * smoothstep(-.55, .75, h)) * mix(.42, 1., smoothstep(.0, .22, abs(h + .10))) + .16 * smoothstep(-.4, -.8, h) + 1.35 * lamp(r); }
float gloss(vec3 r){ return smoothstep(.36, .44, r.y) * smoothstep(-.74, -.64, r.x) * smoothstep(.22, .12, r.x) * mix(.55, 1., smoothstep(.36, .8, r.y)) + .5 * smoothstep(.50, .55, r.x) * smoothstep(.70, .64, r.x) * smoothstep(-.5, .1, r.y); }
vec3 rainbow(float t){ return .5 + .5 * cos(TAU * (t + vec3(.0, .33, .67))); }
vec3 ore(float m){ return m < 1.5 ? vec3(.80, .42, .235) : m < 2.5 ? vec3(.80, .85, .93) : m < 4.5 ? vec3(1., .72, .28) : vec3(.93, .93, 1.); }
vec3 steelLight(vec3 n, float m, float shade, float hue){ float e = room(mirror(n)); vec3 tint = ore(m);
  if (m > 4.5) tint = mix(tint, rainbow(hue + n.x * .55 + n.y * .4), .62) * 1.12;
  vec3 c = tint * (e * 1.02 + .10) * mix(.45, 1., shade) + mix(tint, vec3(1), .7) * pow(sat(e - 1.), 1.5) * .75; return c; }
vec3 glassLight(vec3 n, vec3 base, float m, float shade, float hue, vec2 q, vec2 tilt){ float d = .78 + .34 * sat(dot(n, vec3(-.32, .52, .79)));
  vec3 c = pow(base, vec3(1. + (1. - shade) * 1.7)) * d * mix(.62, 1., shade);
  if (m > 2.5) { float a = atan(q.y, q.x), r = length(q); c *= 1. + .17 * sin(a * 72.) * sin(a * 2. - (tilt.x - tilt.y) * 5. + 1.2) * smoothstep(.12, .4, r) * (1. - .75 * smoothstep(.55, .95, lum(base))); }
  if (m > 4.5) { float rich = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b)); c = mix(c, c * .6 + rainbow(hue + n.x * .7 + n.y * .5) * (.10 + .55 * lum(c)), mix(.66, .20, sat(rich * 1.3))); }
  vec3 r = mirror(n); float f = pow(1. - sat(n.z), 3.); return c + gloss(r) * (.34 + .5 * f) + room(r) * (.03 + .4 * f); }
// at: linke untere ecke und größe der kachel im bild
vec4 pin(vec2 v, vec2 tilt, float roll, float m, vec4 at, float extent, float px){
  float cx = cos(tilt.x), sx = sin(tilt.x), cy = cos(tilt.y), sy = sin(tilt.y); vec3 N = vec3(sx * cy, sy, cx * cy), X = vec3(cx, 0., -sx), Y = cross(N, X); float side = N.z < 0. ? -1. : 1., nz = side * max(abs(N.z), .07);
  mat2 turned = rot(roll); float lod = max(0., log2(float(textureSize(uTex, 0).y) * at.w * .5 / extent / px));
  vec4 F = vec4(0); vec2 q = vec2(0), u = vec2(0); float cover = 0., depth = 0.;
  for (int i = 0; i < 5; i++) { float t = side * THICK * (1. - float(i) * .5); float z = (t - dot(v, N.xy)) / nz; vec3 P = vec3(v, z); q = turned * vec2(dot(P, X), dot(P, Y)); u = clamp(q / extent * .5 + .5, .004, .996);
    F = textureLod(uTex, at.xy + (u * vec2(.5, 1.) + vec2(.5, 0)) * at.zw, lod); cover = sat((F.z - .5) * ${(OUTLINE / 100).toFixed(2)} * px * (i == 0 ? max(.35, abs(N.z)) : 1.) + .5); if (cover > .5 || (i == 0 && abs(N.z) > .995)) break; depth = float(i + 1); }
  if (cover <= .002) return vec4(0);
  vec2 g = (F.xy * 2. - 1.) * turned; float hue = q.x * .35 + q.y * .25 + tilt.x * .8 - tilt.y * .6; vec3 c;
  if (depth > .5) { vec2 d = g / max(length(g), .001); vec3 n = normalize(X * d.x + Y * d.y + N * side * .15); c = steelLight(n, m, .55, hue) * .8; }
  else if (side < 0.) { vec3 n = normalize(X * g.x * .8 + Y * g.y * .8 - N * (1. + .06 * sin(q.y * 160.))); c = steelLight(n, m, 1., hue) * 1.3; float post = min(length(q - vec2(.30, .04)), length(q + vec2(.30, -.04))); c *= mix(1., .55, smoothstep(.17, .155, post) * smoothstep(.115, .13, post)); }
  else { vec4 A = textureLod(uTex, at.xy + u * vec2(.5, 1.) * at.zw, lod); float glass = sat((F.w - .5) * ${(GLASS / 100).toFixed(2)} * px + .5);
    vec3 n = normalize(X * (g.x + q.x * .10) + Y * (g.y + q.y * .10) + N * sqrt(max(.04, 1. - dot(g, g)))); vec3 metal_ = glass < 1. ? steelLight(n, m, A.a, hue) : vec3(0);
    vec3 s = normalize(X * (g.x * .75 + q.x * .30) + Y * (g.y * .75 + q.y * .30) + N * sqrt(max(.04, 1. - dot(g, g)))); c = mix(metal_, glassLight(s, A.rgb, m, A.a, hue, q, tilt), glass); }
  return solid(min(c, 1.), cover); }
float pinShade(vec2 v, vec2 tilt, float roll, vec4 at, float extent, float px){ vec2 q = rot(roll) * (v / vec2(max(.2, abs(cos(tilt.x))), 1.)); vec2 u = clamp(q / extent * .5 + .5, .004, .996); float lod = 2. + max(0., log2(float(textureSize(uTex, 0).y) * at.w * .5 / extent / px)); return smoothstep(.36, .72, textureLod(uTex, at.xy + (u * vec2(.5, 1.) + vec2(.5, 0)) * at.zw, lod).z); }
`;
