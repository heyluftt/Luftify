import { OWN } from "./ownColor";

export const FRAME = { extent: 1.6, minScale: 2 };

export const TOOLS = `${OWN}
const vec2 SUN = vec2(-.6, .8);
// spiegelraum: heller himmel, dunkler boden, fenster links, röhre rechts
float room(vec3 r){
  float y = r.y + .12 * r.x, e = mix(mix(.03, .40, smoothstep(-.10, -1., y)), mix(.95, .40, smoothstep(.0, .75, y)), smoothstep(-.06, .05, y));
  e += 2.4 * smoothstep(.36, .46, y) * smoothstep(.93, .80, y) * smoothstep(-.80, -.66, r.x) * smoothstep(.26, .12, r.x);
  return e + 1.5 * smoothstep(.70, .78, r.x) * smoothstep(.97, .90, r.x) * smoothstep(-.55, -.15, r.y);
}
// schatten eines erhabenen rings aufs bild
float sink(vec2 p, float r, float R, float depth){ float k = depth * (.75 + .6 * dot(p, SUN) / max(r, .01)); return pow(smoothstep(R - k, R, r), 1.6) * step(r, R + .02); }
float drop(vec2 p, float R){ float k = length(p + SUN * .035) - R; return exp(-max(k, 0.) * 16.) * smoothstep(1.6, 1.46, length(p)) * mix(.30, .5, uDark); }
float ring(float r, float a, float b){ float e = .8 / uPx; return smoothstep(a - e, a + e, r) * smoothstep(b + e, b - e, r); }
float rough(vec2 p){ return noise(p) * .67 + noise(p * 2.13 + 9.7) * .33; }
float rough3(vec2 p){ return noise(p) * .56 + noise(p * 2.07 + 9.7) * .29 + noise(p * 4.3 + 3.1) * .15; }
vec2 seg(vec2 p, vec4 s){ vec2 v = p - s.xy, d = s.zw - s.xy; float t = sat(dot(v, d) / max(dot(d, d), 1e-5)); v -= d * t; return vec2(dot(v, v), t); }
`;
