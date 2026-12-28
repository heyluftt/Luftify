import type { DailyListeningActivity } from "../analyticsTypes";

/** Change against the period before (-1 … ∞); nothing without a period before. */
export function change(current: number, previous: number | undefined | null): number | undefined {
  if (previous == null || previous <= 0) return undefined;
  return current / previous - 1;
}

export function strongestDay(days: DailyListeningActivity[]): DailyListeningActivity | undefined {
  const best = days[indexOfMax(days.map((day) => day.listeningMs))];
  return best && best.listeningMs > 0 ? best : undefined;
}

export function indexOfMax(values: number[]): number {
  return values.reduce((best, value, index) => (value > values[best]! ? index : best), 0);
}
