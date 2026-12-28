import type { CSSProperties } from "react";
import { recapHours } from "./recapChartData";
import type { ListeningRecap } from "./recapTypes";

const INNER = 58;
const REACH = 38;

export function RecapClock({ recap, peakHour, label }: { recap: ListeningRecap; peakHour: number | undefined; label: string | undefined }) {
  const hours = recapHours(recap.overview.hourlyActivity ?? []);
  const max = Math.max(...hours);
  if (max <= 0) return null;
  return <div className="recap-clock" aria-hidden="true">
    <svg viewBox="-112 -112 224 224">
      {hours.map((value, hour) => <g key={hour} transform={`rotate(${hour * 15})`}>
        <line className="recap-clock-rail" y1={-INNER} y2={-INNER - REACH} />
        {value > 0 && <line className={hour === peakHour ? "recap-clock-bar is-peak" : "recap-clock-bar"} pathLength={1}
          y1={-INNER} y2={-INNER - Math.max(4, value / max * REACH)} style={{ "--recap-delay": `${350 + hour * 26}ms` } as CSSProperties} />}
      </g>)}
      {[0, 6, 12, 18].map((hour) => <text key={hour} x={Math.sin(hour * Math.PI / 12) * 106} y={-Math.cos(hour * Math.PI / 12) * 106}>{hour}</text>)}
    </svg>
    {label && <strong>{label}</strong>}
  </div>;
}
