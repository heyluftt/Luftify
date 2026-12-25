import type { CSSProperties } from "react";
import { CENTER, fixed, polar, seeded } from "./frameGeometry";

const C = CENTER;
const pick = seeded(11);
const beat = (speed: number, delay: number) => ({ "--speed": `${speed.toFixed(2)}s`, "--d": `${delay.toFixed(2)}s` }) as CSSProperties;

// zunge nach außen, spitze leicht zur seite
const tongue = (w: number, h: number) =>
  `M${fixed(-w / 2)} 2C${fixed(-w * .62)} ${fixed(-h * .3)} ${fixed(-w * .3)} ${fixed(-h * .5)} ${fixed(-w * .06)} ${fixed(-h * .7)}`
  + `C${fixed(w * .1)} ${fixed(-h * .84)} ${fixed(w * .16)} ${fixed(-h * .93)} ${fixed(w * .42)} ${fixed(-h)}`
  + `C${fixed(w * .3)} ${fixed(-h * .7)} ${fixed(w * .66)} ${fixed(-h * .42)} ${fixed(w / 2)} 2Z`;
const ring = (count: number, turn: number, low: number, high: number) => Array.from({ length: count }, (_, index) => ({
  angle: turn + index * 360 / count + (pick() - .5) * 9, height: low + pick() * (high - low), width: 15 + pick() * 6, speed: .55 + pick() * .7, delay: -pick() * 2,
}));
const TONGUES = [...ring(15, 0, 13, 24), ...ring(9, 12, 7, 13)];
const SPARKS = Array.from({ length: 7 }, () => ({ angle: pick() * 360, speed: 1.6 + pick() * 1.6, delay: -pick() * 3, size: .9 + pick() * .8 }));

// die zungen verschmelzen im filter und schneiden das feuer aus einem verlauf
export function EmberFrame({ id }: { id: string }) {
  return <>
    <defs>
      <filter id={`${id}-melt`} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="1.7" />
        <feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 15 -5.5" />
      </filter>
      <radialGradient id={`${id}-fire`} gradientUnits="userSpaceOnUse" cx={C} cy={C} r="76">
        <stop offset=".7" stopColor="var(--profile-paper)" /><stop offset=".725" stopColor="var(--frame-light)" />
        <stop offset=".8" stopColor="var(--frame)" /><stop offset=".95" stopColor="var(--frame-facet)" stopOpacity=".75" />
        <stop offset="1" stopColor="var(--frame-facet)" stopOpacity="0" />
      </radialGradient>
      <mask id={`${id}-flames`} maskUnits="userSpaceOnUse" x="-20" y="-20" width="160" height="160">
        <g filter={`url(#${id}-melt)`}>
          <circle cx={C} cy={C} r="54" stroke="white" strokeWidth="4" />
          {TONGUES.map(({ angle, height, width, speed, delay }, index) => {
            const [x, y] = polar(angle, 53.4);
            return <g key={index} transform={`translate(${fixed(x)} ${fixed(y)}) rotate(${fixed(angle)})`}>
              <path className="frame-flame" style={beat(speed, delay)} d={tongue(width, height)} fill="white" />
            </g>;
          })}
        </g>
      </mask>
    </defs>
    <circle cx={C} cy={C} r="52" stroke="var(--frame-dark)" strokeWidth="5" />
    <rect x="-20" y="-20" width="160" height="160" fill={`url(#${id}-fire)`} mask={`url(#${id}-flames)`} />
    {SPARKS.map(({ angle, speed, delay, size }, index) => {
      const [x, y] = polar(angle, 62);
      return <g key={index} transform={`translate(${fixed(x)} ${fixed(y)}) rotate(${fixed(angle)})`}>
        <circle className="frame-spark" r={fixed(size)} fill="var(--frame-light)" style={beat(speed, delay)} />
      </g>;
    })}
  </>;
}

const zap = seeded(23);
function bolt(from: number, span: number, base = 60, swing = 13) {
  const steps = Math.round(span / 7);
  return Array.from({ length: steps + 1 }, (_, step) => {
    const edge = step === 0 || step === steps;
    const [x, y] = polar(from + step * span / steps + (edge ? 0 : (zap() - .5) * 3), edge ? 54.4 : base + (zap() - .5) * swing);
    return `${step ? "L" : "M"}${fixed(x)} ${fixed(y)}`;
  }).join("");
}
// dauerndes knistern: zwei zackige ringe im wechsel
const crackle = () => Array.from({ length: 40 }, (_, step) => {
  const [x, y] = polar(step * 9 + (zap() - .5) * 4, 57.2 + (zap() - .5) * 4.4);
  return `${step ? "L" : "M"}${fixed(x)} ${fixed(y)}`;
}).join("") + "Z";
const CRACKLE = [crackle(), crackle()];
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
