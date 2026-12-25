import { Fragment, type CSSProperties } from "react";
import { useMayMove } from "../../media/MotionMedia";
import { CENTER, fixed, polar, seeded } from "./frameGeometry";

const C = CENTER;
const pick = seeded(11);
const beat = (speed: number, delay: number) => ({ "--speed": `${speed.toFixed(2)}s`, "--d": `${delay.toFixed(2)}s` }) as CSSProperties;

const SPARKS = Array.from({ length: 9 }, () => {
  const angle = (pick() - .5) * 170;
  const [x, y] = polar(angle, 56 + pick() * 8);
  return { x, y, drift: (pick() - .5) * 14, speed: 1.5 + pick() * 1.7, delay: -pick() * 3, size: .8 + pick() * .9 };
});
// schwellen: außen, mitte, kern
const LAYERS = [[.034, "var(--frame-facet)", .35], [.06, "var(--frame)", .95], [.17, "var(--frame-light)", 1], [.42, "var(--profile-paper)", 1]] as const;
const SHARP = 40;

// hitze vom ring mal rauschen, das nach oben zieht: wo beides reicht, brennt es
export function EmberFrame({ id }: { id: string }) {
  const moving = useMayMove();
  return <>
    <defs>
      <filter id={`${id}-fire`} filterUnits="userSpaceOnUse" x="-30" y="-60" width="180" height="290" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".085 .04" numOctaves="2" seed="7" stitchTiles="stitch" x="-30" y="-60" width="180" height="90" result="grain" />
        <feTile in="grain" result="tiles" />
        <feOffset in="tiles" dy="0" result="flow">
          {moving && <animate attributeName="dy" values="0;-90" dur="2.1s" repeatCount="indefinite" />}
        </feOffset>
        {/* die naht der kachel bleibt sonst als feine linie frei */}
        <feColorMatrix in="flow" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0 1" result="solid" />
        <feOffset in="solid" dy="1.5" result="shifted" />
        <feBlend in="solid" in2="shifted" mode="lighten" result="sealed" />
        <feColorMatrix in="sealed" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.8 0 0 0 -.4" result="noise" />
        <feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="near" />
        <feGaussianBlur in="SourceAlpha" stdDeviation="3 10" />
        <feOffset dy="-10" result="up" />
        <feComposite in="near" in2="up" operator="arithmetic" k2="1" k3="2.4" result="heat" />
        {LAYERS.map(([level, color, opacity], index) => <Fragment key={index}>
          <feComposite in="heat" in2="noise" operator="arithmetic" k1={SHARP} k2={-.15 * SHARP} k4={-level * SHARP} result={`cut${index}`} />
          <feFlood floodColor={color} floodOpacity={opacity} />
          <feComposite in2={`cut${index}`} operator="in" result={`fire${index}`} />
        </Fragment>)}
        <feMerge>{LAYERS.map((_, index) => <feMergeNode key={index} in={`fire${index}`} />)}</feMerge>
      </filter>
      <mask id={`${id}-outside`} maskUnits="userSpaceOnUse" x="-30" y="-60" width="180" height="210">
        <rect x="-30" y="-60" width="180" height="210" fill="white" /><circle cx={C} cy={C} r="51.6" fill="black" />
      </mask>
    </defs>
    <circle cx={C} cy={C} r="52" stroke="var(--frame-dark)" strokeWidth="5" />
    <g mask={`url(#${id}-outside)`}><circle cx={C} cy={C} r="54" stroke="white" strokeWidth="4" filter={`url(#${id}-fire)`} /></g>
    <circle cx={C} cy={C} r="53.4" stroke="var(--profile-paper)" strokeOpacity=".85" strokeWidth="1.1" />
    {SPARKS.map(({ x, y, drift, speed, delay, size }, index) => <circle key={index} className="frame-spark" cx={fixed(x)} cy={fixed(y)} r={fixed(size)}
      fill="var(--frame-light)" style={{ ...beat(speed, delay), "--dx": `${drift.toFixed(1)}px` } as CSSProperties} />)}
  </>;
}

const zap = seeded(23);
function bolt(from: number, span: number, base = 60, swing = 13) {
  const steps = Math.round(span / 7);
  const points = Array.from({ length: steps + 1 }, (_, step) => {
    const edge = step === 0 || step === steps;
    return [from + step * span / steps + (edge ? 0 : (zap() - .5) * 3), edge ? 54.4 : base + (zap() - .5) * swing] as const;
  });
  const line = (list: (readonly [number, number])[]) => list.map(([angle, radius], index) => {
    const [x, y] = polar(angle, radius);
    return `${index ? "L" : "M"}${fixed(x)} ${fixed(y)}`;
  }).join("");
  // ein ast zweigt nach außen ab
  const [angle, radius] = points[Math.floor(steps / 2)]!;
  const turn = zap() > .5 ? 1 : -1;
  return line(points) + line([[angle, radius], [angle + turn * 4, radius + 5], [angle + turn * 5.5, radius + 8.5], [angle + turn * 10, radius + 11.5]]);
}
// dauerndes knistern: zwei zackige ringe im wechsel
const crackle = () => Array.from({ length: 40 }, (_, step) => {
  const [x, y] = polar(step * 9 + (zap() - .5) * 4, 57.2 + (zap() - .5) * 4.4);
  return `${step ? "L" : "M"}${fixed(x)} ${fixed(y)}`;
}).join("") + "Z";
const CRACKLE = [crackle(), crackle(), crackle()];
const BOLTS = [[-24, 72], [76, 58], [158, 80], [262, 62]].flatMap(([from, span]) => {
  const speed = 2.4 + zap() * 1.8;
  const delay = -zap() * 4;
  return [
    { path: bolt(from!, span!), speed, delay, still: true },
    { path: bolt(from! + 5, span! - 8), speed, delay: delay - speed * .45, still: false },
  ];
});

export function VoltFrame({ id }: { id: string }) {
  return <>
    <circle cx={C} cy={C} r="52" stroke="var(--frame-dark)" strokeWidth="5" />
    <circle cx={C} cy={C} r="54.2" stroke="var(--frame-light)" strokeWidth="1.6" />
    {CRACKLE.map((path, index) => <path key={index} className="frame-crackle" data-still={index === 0 || undefined} d={path}
      stroke="var(--frame)" strokeWidth="1.3" strokeLinejoin="round" style={{ "--d": `${index * -.13}s` } as CSSProperties} />)}
    {BOLTS.map(({ path, speed, delay, still }, index) => <g key={index} className="frame-zap" data-still={still || undefined} style={beat(speed, delay)}>
      <path d={path} stroke="var(--frame)" strokeOpacity=".7" strokeWidth="5.4" strokeLinejoin="round" strokeLinecap="round" filter={`url(#${id}-soft)`} />
      <path d={path} stroke="var(--frame-spark)" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" />
    </g>)}
    {[["3.4s", "normal", 0], ["5.2s", "reverse", 140]].map(([spin, dir, turn]) => <g key={spin} transform={`rotate(${turn} ${C} ${C})`}>
      <g className="frame-spin" style={{ "--spin": spin, "--dir": dir } as CSSProperties}>
        <circle cx={C} cy={C - 54.2} r="2.3" fill="var(--frame-spark)" filter={`url(#${id}-soft-glow)`} />
      </g>
    </g>)}
  </>;
}
