import { DATA_SLOTS, type FxInput } from "../engine";

export const TAU = Math.PI * 2;
export const wrap = (angle: number) => { const turned = (angle + Math.PI) % TAU; return (turned < 0 ? turned + TAU : turned) - Math.PI; };
export const slots = () => new Float32Array(DATA_SLOTS * 4);
// schubs vom mauszeiger, am kreis entlang
export const flick = (angle: number, input: FxInput) => {
  if (!input.over) return 0;
  const near = Math.max(0, 1 - Math.hypot(input.x - Math.cos(angle) * 1.1, input.y - Math.sin(angle) * 1.1) / .5);
  return near * (-Math.sin(angle) * input.vx + Math.cos(angle) * input.vy);
};
