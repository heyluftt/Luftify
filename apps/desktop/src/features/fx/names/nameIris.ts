import { nameScene } from "./nameKit";

export const PEARL = nameScene(`
vec4 paint(vec2 p){ vec4 t = T(p); if (t.b <= 0.) return vec4(0); vec2 q = p / em(); float d = max(0., -dist(t)); vec3 n = t.r > 0. ? form(p, .095, .9) : vec3(0, 0, 1);
  float f = noise(q * .8 + vec2(uT * .07, 3.)) + .5 * noise(q * 1.9 - vec2(uT * .09, 0.)), ph = q.x * .36 + q.y * .45 + f * 1.1 + n.x * .10 + n.y * .18 - uT * .05 + uData[1].x * .5 + uData[1].y * .3; float a = smoothstep(.15, .85, .5 + .5 * sin(TAU * ph)), b = smoothstep(.2, .8, .5 + .5 * sin(TAU * (ph * .8 + .2))), grow = .5 + .5 * sin(TAU * (ph * 3.4 + f)); float key = pow(sat(dot(n, normalize(vec3(-.35, .60, .72)))), 14.);
  vec3 c = mix(mix(vec3(1., .58, .78), vec3(.42, .90, .98), a), mix(vec3(1., .90, .62), vec3(.76, .70, 1.), a), b); c = mix(c, vec3(1., .985, .97), .45 * grow * grow * mix(.6, 1., big()) + .10); c *= mix(.74, 1.02, smoothstep(-.75, .35, n.y)) ; c += vec3(1) * key * .45;
  if (uDark < .5) { c = mix(mix(vec3(.74, .20, .44), vec3(.04, .44, .54), a), mix(vec3(.62, .36, .20), vec3(.38, .26, .70), a), b); c *= mix(1., .82 + .30 * grow, big()); c = mix(c, vec3(1., .93, .96), .55 * key * big()); }
  vec3 air = mix(vec3(1., .74, .84), vec3(.66, .90, 1.), a); return over(solid(sat(c), t.r), light(air * exp(-d * 11.) * .28 * smoothstep(0., .3, t.b))); }`);

// beugung wie auf einer cd: vom lichtpunkt laufen farbordnungen nach außen
export const HOLO = nameScene(`
vec3 band(float h){ vec3 c = .5 + .5 * cos(TAU * (h + vec3(0., .36, .66))); return sat(c * c * .35 + c * .85 + vec3(.06, .02, .10)); }
vec4 paint(vec2 p){ vec4 t = T(p); if (t.b <= 0.) return vec4(0); vec2 q = p / em(); float lean = sin(uT * .42) * .55 + uData[1].x * .8; vec2 l = q - vec2(lean * half_(), -1.15 - uData[1].y * .4); float a = atan(l.x, l.y), r = length(l);
  vec3 n = t.r > 0. ? form(p, .080, .9) : vec3(0, 0, 1); float ray = .5 + .5 * sin(a * 17. + 2. * sin(a * 6. + uT * .3) + n.x * 1.4); ray = smoothstep(.15, .85, ray); float h = r * .62 + n.y * .10 - lean * .5; vec3 s = band(h);
  vec3 c = mix(mix(vec3(.62, .66, .74), vec3(.95, .97, 1.), .5 + .5 * n.y), s, .18 + .62 * ray); c += vec3(1) * exp(-l.x * l.x * 7.) * .55; c += vec3(1) * smoothstep(.45, .9, n.y - n.x * .3) * .40; vec2 g = q * 21., id = floor(g); float tw = pow(.5 + .5 * sin(h2(id) * 40. + lean * 26. + uT * .6), 40.); c += tw * big() * .8 * smoothstep(.42, .05, length(fract(g) - .5));
  if (uDark < .5) c = mix(c * .55, s * s * .75, .5); float d = max(0., -dist(t)); return over(solid(sat(c), t.r), light(s * exp(-d * 10.) * .26 * smoothstep(0., .3, t.b))); }`);
