import { formatListeningTime } from "../analyticsFormatting";

/** "8 Std. 50 Min." with the numbers large and the units small. */
export function BigTime({ ms }: { ms: number }) {
  const parts = formatListeningTime(ms).split(/(\d[\d.,]*)/).filter((part) => part.trim());
  return <span className="insights-time">{parts.map((part, index) => /^\d/.test(part)
    ? <span key={index}>{part}</span>
    : <small key={index}>{part.trim()}</small>)}</span>;
}
