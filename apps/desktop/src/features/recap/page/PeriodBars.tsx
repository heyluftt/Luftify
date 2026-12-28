export function PeriodBars({ bars, className }: { bars: readonly number[]; className: string }) {
  if (!bars.some((bar) => bar > 0)) return null;
  return <svg className={className} viewBox={`0 0 ${bars.length} 1`} preserveAspectRatio="none" aria-hidden="true">
    {bars.map((bar, index) => bar > 0 && <rect key={index} x={index + .14} y={1 - Math.max(.05, bar)} width=".72" height={Math.max(.05, bar)} />)}
  </svg>;
}
