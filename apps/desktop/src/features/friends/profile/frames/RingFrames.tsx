import { CENTER } from "./frameGeometry";

const C = CENTER;

export function RingFrame({ id }: { id: string }) {
  return <>
    <circle cx={C} cy={C} r="54.6" stroke="var(--frame)" strokeWidth="6.4" />
    <circle cx={C} cy={C} r="51.6" stroke="var(--frame-dark)" strokeOpacity=".8" strokeWidth=".8" />
    <circle cx={C} cy={C} r="54.6" pathLength="100" stroke="var(--profile-paper)" strokeOpacity=".5" strokeWidth="2.2" strokeLinecap="round"
      strokeDasharray="15 85" strokeDashoffset="-58" filter={`url(#${id}-soft)`} />
    <circle cx={C} cy={C} r="60.6" stroke="var(--frame)" strokeOpacity=".5" strokeWidth="1.1" />
  </>;
}
