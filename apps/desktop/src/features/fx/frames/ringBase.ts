import { OWN } from "./ownColor";

export const FRAME = { extent: 1.6, minScale: 2 };

// licht kommt von oben links
export const RING_KIT = `${OWN}
const vec3 SUN = vec3(-.5, .62, .6);
vec4 shed(float r, float inner, float outer, float k){ float s = dot(vPos / max(r, 1e-3), normalize(SUN.xy));
  float on = exp(-max(inner - r, 0.) / (.035 + .035 * max(s, 0.))) * (.55 + .45 * s) * step(r, inner + .02) * smoothstep(.84, .92, r), off = exp(-max(r - outer, 0.) / .05) * (.5 - .5 * s) * step(inner, r) * .7;
  return vec4(0, 0, 0, sat(k * (on + off))); }
vec3 glance(vec3 n){ return reflect(normalize(vec3(vPos * .22, -1.)), n); }
float star(vec2 v, float size){ vec2 q = abs(v) / size; float d = length(v) / size; return (exp(-q.x * 9. - q.y * 1.7) + exp(-q.y * 9. - q.x * 1.7)) * smoothstep(1.6, 0., d) + exp(-d * d * 14.); }
vec3 rich(vec3 c){ c += max(0., .42 - max(c.r, max(c.g, c.b))); float l = lum(c); return max(mix(vec3(l), c, 1.45), c * .5) * (l > .75 ? .86 : 1.); }
float edge(float d){ return sat(.5 - d * uPx); }
float apart(float a, float b){ return abs(mod(a - b + PI, TAU) - PI); }
`;
