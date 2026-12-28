/** Shared by the painted backgrounds. Very wide rows show a slice of the scene around `y`. */
export const SCENERY = `
float pw, side;
vec2 frame(vec2 p, float y){ float A = uRes.x / uRes.y, k = min(1., 3.2 / A); pw = k / uPx; side = min(A, 3.2); return vec2(p.x * k, p.y * k + y * (1. - k)); }
float cut(float e){ return smoothstep(-pw, pw, e); }
float grain(vec2 p){ return (h2(floor(p / pw) + floor(uT * 12.)) - .5) * .022; }
float starry(vec2 p, float s, float keep){ vec2 g = p * s, id = floor(g); float m = pow(h2(id + 8.), 6.), r0 = mix(.0016, .0052, m), r = max(r0, pw * .62), d = length(fract(g) - .5 - (h22(id + 3.) - .5) * .7) / s;
  return step(keep, h2(id)) * (.30 + .9 * m) * min(1., r0 / r * 2.2) * exp(-d * d / (r * r)) * (.72 + .28 * sin(uT * (.8 + h2(id + 5.) * 2.) + h2(id) * 40.)); }
float peaks(float x, float s){ float a = .5, v = 0.; for (int i = 0; i < 6; i++) { v += a * abs(noise(vec2(x, s)) * 2. - 1.); x = x * 2.07 + 3.7; a *= .48; } return 1. - v; }
`;
