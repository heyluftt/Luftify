import { CENTER } from "./frameGeometry";

const C = CENTER;
const GLINT = "M0-7L1-1L7 0L1 1L0 7L-1 1L-7 0L-1-1Z";

export function RingFrame({ id }: { id: string }) {
  return <>
    <circle cx={C} cy={C} r="54.6" stroke="var(--frame)" strokeWidth="6.4" />
    <circle cx={C} cy={C} r="51.6" stroke="var(--frame-dark)" strokeOpacity=".8" strokeWidth=".8" />
    <circle cx={C} cy={C} r="54.6" pathLength="100" stroke="var(--profile-paper)" strokeOpacity=".5" strokeWidth="2.2" strokeLinecap="round"
      strokeDasharray="15 85" strokeDashoffset="-58" filter={`url(#${id}-soft)`} />
    <circle cx={C} cy={C} r="60.6" stroke="var(--frame)" strokeOpacity=".5" strokeWidth="1.1" />
  </>;
}

export function Glints() {
  return <>
    <g transform="translate(100 20)"><path className="frame-glint" d={GLINT} fill="var(--profile-paper)" /></g>
    <g transform="translate(17 96) scale(.6)"><path className="frame-glint" style={{ animationDelay: "-1.7s" }} d={GLINT} fill="var(--profile-paper)" /></g>
  </>;
}
