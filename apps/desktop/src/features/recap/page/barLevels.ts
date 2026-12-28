import type { DailyListeningActivity } from "../../analytics/analyticsTypes";

const DAY_MS = 86_400_000;

export function barLevels(days: readonly DailyListeningActivity[], fromMs: number, toMs: number, limit = 60): number[] {
  const span = Math.max(1, Math.round((toMs - fromMs) / DAY_MS));
  const count = Math.min(limit, span);
  const bars = Array.from({ length: count }, () => 0);
  for (const day of days) {
    const noon = day.dayStartMs + DAY_MS / 2;
    if (noon < fromMs || noon >= toMs) continue;
    bars[Math.min(count - 1, Math.floor((noon - fromMs) / (toMs - fromMs) * count))]! += day.listeningMs;
  }
  const max = Math.max(...bars);
  return max > 0 ? bars.map((bar) => bar / max) : bars;
}
