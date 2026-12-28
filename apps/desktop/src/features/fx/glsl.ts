export const VERTEX = `#version 300 es
uniform vec2 uRes; uniform float uExtent; out vec2 vPos;
void main(){ vec2 q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; vPos = q * uExtent * vec2(uRes.x / uRes.y, 1.); gl_Position = vec4(q, 0., 1.); }`;

export const FRAGMENT_HEAD = `#version 300 es
precision highp float;
in vec2 vPos; out vec4 o;
uniform vec2 uRes, uMouse; uniform float uExtent, uT, uPx, uDark, uSeed; uniform vec3 uAcc; uniform vec4 uParams; uniform vec4 uData[32]; uniform sampler2D uTex;
const float PI = 3.14159265, TAU = 6.2831853;
#define sat(x) clamp(x, 0., 1.)
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float h1(float n){ return fract(sin(n * 127.1 + 11.7) * 43758.5453); }
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec2 p){ p += 61.37; vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float noise(vec3 p){ p += 61.37; vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.3; a *= .5; } return s; }
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.3; a *= .5; } return s; }
vec3 turn(vec3 c, float a){ vec3 k = vec3(.57735); return sat(c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a))); }
// nachbarfarbe, lieber richtung violett als grün
vec3 kin(vec3 c, float a){ vec3 x = turn(c, a), y = turn(c, -a); return x.g < y.g ? x : y; }
float lum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
vec4 over(vec4 a, vec4 b){ return a + b * (1. - a.a); }
vec4 solid(vec3 c, float a){ a = sat(a); return vec4(c * a, a); }
// licht: deckt nur so weit, wie es leuchtet
vec4 light(vec3 c){ c = max(c, 0.); float a = max(c.r, max(c.g, c.b)); if (uDark < .5) { c *= .82; } return vec4(min(c, 1.), sat(a)); }
vec3 film(vec3 x){ return sat((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)); }
const vec3 GOLD = vec3(1., .74, .33);
// fotostudio: zwei softboxen, ein streifen, dunkler boden
float studio(vec3 r){
  float a = smoothstep(.45, .75, r.y) * smoothstep(-.75, -.1, r.x) * smoothstep(.85, .25, r.x);
  float b = smoothstep(.55, .72, -r.x) * smoothstep(-.6, .1, r.y) * smoothstep(.9, .4, r.y);
  float c = smoothstep(.80, .90, r.x) * smoothstep(-.7, .2, r.y);
  float d = smoothstep(.86, .97, r.z) * .22;
  return .05 + a * 1.9 + b * 1.1 + c * .9 + d + .18 * smoothstep(-.2, .6, r.y) + .12 * smoothstep(-.5, -.95, r.y);
}
vec3 mirror(vec3 n){ return 2. * n.z * n - vec3(0, 0, 1); }
vec3 spin(vec3 r, float a){ r.xy *= rot(a); return r; }
vec3 metal(vec3 n, vec3 tint, float a){ vec3 r = spin(mirror(n), a); float e = studio(r); float f = pow(1. - sat(n.z), 4.); return film(mix(tint, vec3(1), f * .6 + sat(e - 1.2) * .35) * e * 1.15); }
// wulst um den kreis; x läuft von -1 innen bis 1 außen
vec4 tube(vec2 p, float R, float w, out vec3 n){ float r = length(p), x = (r - R) / w; vec2 d = p / max(r, 1e-4);
  n = vec3(d * clamp(x, -1., 1.), sqrt(max(0., 1. - x * x))); return vec4(x, r, 1. - smoothstep(1. - 1.6 / (w * uPx), 1. + .4 / (w * uPx), abs(x)), 0.); }
// nie dünner als ein paar pixel
float wide(float w, float px){ return max(w, px / uPx); }
float disc(vec2 p, float r){ return 1. - smoothstep(r - .8 / uPx, r + .8 / uPx, length(p)); }
`;
