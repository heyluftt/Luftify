import { OWN } from "./ownColor";

export const SKY = `${OWN}
float arc(float a){ return mod(a + PI, TAU) - PI; }
float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f)); }
// rauschen, das in x nahtlos um den kreis läuft
float pn(vec2 p, float w){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = mod(i.x, w), b = mod(i.x + 1., w); i.y += 37.;
  return mix(mix(h2(vec2(a, i.y)), h2(vec2(b, i.y)), f.x), mix(h2(vec2(a, i.y + 1.)), h2(vec2(b, i.y + 1.)), f.x), f.y); }
vec3 rich(vec3 c){ return mix(c, c * c, .55) * 1.2; }
vec3 glow(vec3 c){ return 1. - exp(-max(c, 0.) * 1.7); }
// auf hellem grund wird aus weiß die farbe, nur der kern bleibt hell
vec4 shine(vec3 raw){ vec3 c = glow(raw); if (uDark > .5) return light(c);
  float a = max(c.r, max(c.g, c.b)), low = min(raw.r, min(raw.g, raw.b)), s = (a - min(c.r, min(c.g, c.b))) / max(a, .01);
  vec3 h = c / max(a, .01); h = mix(rich(uAcc), mix(vec3(lum(h)), h, 1.5) * .9, smoothstep(.1, .7, s)); h *= mix(vec3(1), h, .75 * a); return solid(sat(mix(h, vec3(1), smoothstep(1.2, 5., low))), a); }
`;
