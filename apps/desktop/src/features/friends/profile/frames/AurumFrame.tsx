import type { CSSProperties } from "react";
import { CENTER, fixed, polar } from "./frameGeometry";

const C = CENTER;
const LEAVES = [0, 1, 2, 3, 4, 5, 6, 7, 8];

function Branch({ id }: { id: string }) {
  return <g>
    {LEAVES.map((leaf) => {
      const angle = 194 + leaf * 12.5;
      const outward = leaf % 2 === 0;
      const [x, y] = polar(angle, outward ? 61 : 57.4);
      return <g key={leaf} className="frame-leaf" style={{ "--d": `${-leaf * .35}s` } as CSSProperties}
        transform={`translate(${fixed(x)} ${fixed(y)}) rotate(${angle + (outward ? 62 : 118)}) scale(${(2.1 - leaf * .08).toFixed(2)})`}>
        <path d="M0 0Q-2.9-4.6 0-9.8Q2.9-4.6 0 0Z" fill={`url(#${id}-gold)`} stroke="var(--profile-gold-shadow)" strokeOpacity=".7" strokeWidth=".3" />
        <path d="M0-.6V-8" stroke="var(--profile-gold-shadow)" strokeOpacity=".5" strokeWidth=".3" />
      </g>;
    })}
  </g>;
}

export function AurumFrame({ id }: { id: string }) {
  const [gx, gy] = polar(180, 60);
  return <>
    <circle cx={C} cy={C} r="53.4" stroke={`url(#${id}-gold)`} strokeWidth="5" />
    <circle cx={C} cy={C} r="51" stroke="var(--profile-gold-shadow)" strokeWidth=".8" />
    <circle cx={C} cy={C} r="55.9" stroke="var(--profile-gold-light)" strokeOpacity=".8" strokeWidth=".5" />
    <g className="frame-spin" style={{ "--spin": "9s" } as CSSProperties}>
      <circle cx={C} cy={C} r="53.4" pathLength="100" stroke="var(--profile-gold-light)" strokeWidth="2.6" strokeLinecap="round"
        strokeDasharray="6 94" filter={`url(#${id}-soft)`} />
    </g>
    <Branch id={id} />
    <g transform="translate(120 0) scale(-1 1)"><Branch id={id} /></g>
    <g transform={`translate(${fixed(gx)} ${fixed(gy)})`}>
      <path d="M0-5L3.4 0L0 5L-3.4 0Z" fill={`url(#${id}-gold)`} stroke="var(--profile-gold-light)" strokeWidth=".5" />
      <path d="M0-5L0 5L3.4 0Z" fill="var(--profile-paper)" fillOpacity=".4" />
      <path className="frame-glint" d="M0-9L.9-1L9 0L.9 1L0 9L-.9 1L-9 0L-.9-1Z" fill="var(--profile-gold-light)" />
    </g>
  </>;
}
