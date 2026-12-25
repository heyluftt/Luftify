import type { CSSProperties } from "react";
import { CENTER, donut, fixed, polar, seeded, sector, wavy } from "./frameGeometry";

const C = CENTER;
const GROOVES = [52.6, 54.3, 55.8, 57.6, 59, 60.8, 62.4];

export function VinylFrame({ id, gold = false }: { id: string; gold?: boolean }) {
  return <g className="frame-vinyl" data-gold={gold || undefined}>
    <path d={donut(49, 64.6)} fillRule="evenodd" fill={gold ? `url(#${id}-gold)` : "var(--vinyl)"} />
    {GROOVES.map((radius) => <circle key={radius} cx={C} cy={C} r={radius} stroke="var(--vinyl-groove)" strokeWidth=".6" />)}
    <g mask={`url(#${id}-disc)`}><g className="frame-sway" filter={`url(#${id}-soft)`}>
      <path d={sector(-34, 8, 49, 65)} fill="var(--profile-paper)" fillOpacity={gold ? .6 : .34} />
      <path d={sector(146, 188, 49, 65)} fill="var(--profile-paper)" fillOpacity={gold ? .45 : .24} />
    </g></g>
    <circle cx={C} cy={C} r="50.4" stroke={gold ? "var(--profile-gold-shadow)" : "var(--frame)"} strokeWidth="1.9" />
    <circle cx={C} cy={C} r="64.6" stroke="var(--vinyl-rim)" strokeWidth=".7" />
  </g>;
}

const BARS = 24;
const pick = seeded(31);
const BAR_BEAT = Array.from({ length: BARS }, () => ({ speed: .55 + pick() * .7, delay: -pick() * 2, top: .55 + pick() * .45 }));

export function EqualizerFrame({ id }: { id: string }) {
  return <>
    <circle cx={C} cy={C} r="52" stroke="var(--frame-dark)" strokeWidth="5" />
    <circle cx={C} cy={C} r="53.8" stroke="var(--frame)" strokeWidth="1.4" />
    {BAR_BEAT.map(({ speed, delay, top }, index) => {
      const angle = index * 360 / BARS;
      const [x, y] = polar(angle, 55);
      return <g key={index} transform={`translate(${fixed(x)} ${fixed(y)}) rotate(${fixed(angle)})`}>
        <rect className="frame-bar" x="-2.5" y="-13.5" width="5" height="13.5" rx="2.5" fill={`url(#${id}-bar)`}
          style={{ "--speed": `${speed.toFixed(2)}s`, "--d": `${delay.toFixed(2)}s`, "--top": top.toFixed(2) } as CSSProperties} />
      </g>;
    })}
  </>;
}

const WAVES = [
  { path: wavy(57, 2.6, 7), color: "var(--frame)", width: 3, spin: "18s", dir: "normal" },
  { path: wavy(57, 3, 5), color: "var(--frame-facet)", width: 2, spin: "13s", dir: "reverse" },
  { path: wavy(57.4, 2.2, 9), color: "var(--frame-light)", width: 1.1, spin: "26s", dir: "normal" },
];

export function WaveFrame() {
  return <>
    <circle cx={C} cy={C} r="51.8" stroke="var(--frame-dark)" strokeWidth="4.4" />
    {WAVES.map(({ path, color, width, spin, dir }) => <g key={spin} className="frame-spin" style={{ "--spin": spin, "--dir": dir } as CSSProperties}>
      <path d={path} stroke={color} strokeWidth={width} strokeLinejoin="round" strokeOpacity=".92" />
    </g>)}
  </>;
}
