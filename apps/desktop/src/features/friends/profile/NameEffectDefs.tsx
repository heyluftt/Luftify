import { Fragment } from "react";
import { useMayMove } from "../media/MotionMedia";

const LAYERS = [[.09, "var(--profile-fire-deep)"], [.2, "var(--profile-fire)"], [.62, "var(--profile-fire-light)"]] as const;
const SHARP = 34;

// flammen über dem namen: hitze der buchstaben mal rauschen, das nach oben zieht
function Fire({ id, tile, grain, rise, seconds }: { id: string; tile: number; grain: string; rise: number; seconds: number }) {
  const moving = useMayMove();
  return <filter id={id} x="-15%" y="-130%" width="130%" height="700%" colorInterpolationFilters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency={grain} numOctaves="2" seed="5" stitchTiles="stitch" x={-tile} y="0" width={tile * 8} height={tile} result="grain" />
    <feTile in="grain" result="tiles" />
    <feOffset in="tiles" dy="0" result="flow">
      {moving && <animate attributeName="dy" values={`0;${-tile}`} dur={`${seconds}s`} repeatCount="indefinite" />}
    </feOffset>
    <feColorMatrix in="flow" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0 1" result="solid" />
    <feOffset in="solid" dy="1.5" result="shifted" />
    <feBlend in="solid" in2="shifted" mode="lighten" result="sealed" />
    <feColorMatrix in="sealed" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.8 0 0 0 -.4" result="noise" />
    <feGaussianBlur in="SourceAlpha" stdDeviation={rise * .2} result="near" />
    <feGaussianBlur in="SourceAlpha" stdDeviation={`${rise * .28} ${rise}`} />
    <feOffset dy={-rise} result="up" />
    <feComposite in="near" in2="up" operator="arithmetic" k2=".7" k3="1.8" result="heat" />
    {LAYERS.map(([level, color], index) => <Fragment key={index}>
      <feComposite in="heat" in2="noise" operator="arithmetic" k1={SHARP} k2={-.15 * SHARP} k4={-level * SHARP} result={`cut${index}`} />
      <feFlood floodColor={color} />
      <feComposite in2={`cut${index}`} operator="in" result={`fire${index}`} />
    </Fragment>)}
    <feMerge>{LAYERS.map((_, index) => <feMergeNode key={index} in={`fire${index}`} />)}</feMerge>
  </filter>;
}

export function NameEffectDefs() {
  return <svg className="name-effect-defs" width="0" height="0" aria-hidden="true">
    <Fire id="luft-name-fire" tile={64} grain=".15 .06" rise={2.8} seconds={1.25} />
    <Fire id="luft-name-fire-lg" tile={128} grain=".075 .03" rise={6.4} seconds={1.7} />
  </svg>;
}
