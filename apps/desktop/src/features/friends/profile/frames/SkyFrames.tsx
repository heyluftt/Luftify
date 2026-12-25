import type { CSSProperties } from "react";
import { CENTER } from "./frameGeometry";

const C = CENTER;
const TILT = -22;
const RX = 70;
const RY = 17;
const RING = `M${C - RX} ${C}A${RX} ${RY} 0 1 0 ${C + RX} ${C}A${RX} ${RY} 0 1 0 ${C - RX} ${C}Z`;

export function OrbitFrame({ id, layer }: { id: string; layer: "back" | "front" }) {
  const front = layer === "front";
  return <g className="frame-rock"><g transform={`rotate(${TILT} ${C} ${C})`}>
    {!front && <circle cx={C} cy={C} r="54" stroke="var(--frame)" strokeOpacity=".6" strokeWidth="3" />}
    <g mask={`url(#${id}-${front ? "near" : "far"})`}>
      <path d={RING} stroke="var(--frame)" strokeOpacity=".4" strokeWidth="6" filter={`url(#${id}-soft)`} />
      <path d={RING} stroke={`url(#${id}-orbit)`} strokeWidth="2.2" />
      <path className="frame-orbit-trail" d={RING} pathLength="100" stroke="var(--frame-spark)" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="12 88" />
      <circle r="3.8" fill="var(--frame-light)" filter={`url(#${id}-soft)`}><animateMotion dur="9s" repeatCount="indefinite" path={RING} /></circle>
      <circle r="2" fill="var(--frame-spark)"><animateMotion dur="14s" begin="-5s" repeatCount="indefinite" path={RING} /></circle>
    </g>
  </g></g>;
}

const TAIL = [42, 33, 25, 18, 12, 7, 3];

function Comet({ id, radius, size, color }: { id: string; radius: number; size: number; color: string }) {
  return <>
    {TAIL.map((length, step) => <circle key={length} cx={C} cy={C} r={radius} pathLength="100" stroke={color} strokeOpacity=".28"
      strokeWidth={(1.2 + step * .6) * size} strokeLinecap="round" strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={length - 50} />)}
    <circle cx={C - radius} cy={C} r={4.2 * size} fill="var(--frame-spark)" filter={`url(#${id}-soft-glow)`} />
  </>;
}

export function CometFrame({ id }: { id: string }) {
  return <>
    <circle cx={C} cy={C} r="52" stroke="var(--frame-dark)" strokeWidth="4.6" />
    <circle cx={C} cy={C} r="56.6" stroke="var(--frame)" strokeOpacity=".28" strokeWidth="1.2" />
    <g className="frame-spin" style={{ "--spin": "4.6s" } as CSSProperties}><Comet id={id} radius={56.6} size={1} color="var(--frame-light)" /></g>
    <g className="frame-spin" style={{ "--spin": "8s", "--dir": "reverse" } as CSSProperties}><Comet id={id} radius={62} size={.55} color="var(--frame-facet)" /></g>
  </>;
}
