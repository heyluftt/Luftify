// zu dunkel oder weiß auf weiß sieht man nicht
export const OWN = `
vec3 own(){ vec3 c = uAcc; float m = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b)); c = (c + .03) * max(1., .52 / (m + .03));
  return uDark < .5 ? mix(c, vec3(.36, .43, .58), smoothstep(.72, .92, low)) : c; }
#define uAcc own()
`;
