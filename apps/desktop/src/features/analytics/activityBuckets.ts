import type { DailyListeningActivity } from "./analyticsTypes";

export type CalendarGranularity = "day" | "week" | "month" | "year";
export type ActivityGranularity = "hour" | CalendarGranularity;

export interface ActivityBucket {
  key: string;
  /** Local start of the bucket in epoch ms. */
  start: number;
  listeningMs: number;
}

const MILLIS_PER_DAY = 86_400_000;

/** Few enough bars to stay readable in a narrow column. */
export function activityGranularity(dayCount: number): CalendarGranularity {
  if (dayCount <= 45) return "day";
  if (dayCount <= 130) return "week";
  return dayCount <= 1_100 ? "month" : "year";
}

/**
 * Calendar buckets from the first to the last day of the range, including
 * silent ones, so gaps in listening stay visible.
 */
export function calendarBuckets(
  activity: DailyListeningActivity[],
  fromUnixMs: number,
  toUnixMs: number,
  timezoneOffsetMinutes: number,
  granularity: CalendarGranularity,
): ActivityBucket[] {
  if (activity.length === 0) return [];
  const offset = timezoneOffsetMinutes * 60_000;
  // "Local" timestamps: UTC fields of these read as local calendar fields.
  const toLocalDay = (value: number) => Math.floor((value + offset) / MILLIS_PER_DAY) * MILLIS_PER_DAY;
  // local midnight, an hour off when the clocks changed since
  const firstDay = fromUnixMs > 0
    ? Math.round((fromUnixMs + offset) / MILLIS_PER_DAY) * MILLIS_PER_DAY
    : toLocalDay(Math.min(...activity.map((day) => day.dayStartMs)));
  const lastDay = toLocalDay(toUnixMs - 1);
  if (lastDay < firstDay) return [];

  const bucketStart = (localDay: number) => {
    if (granularity === "day") return localDay;
    const date = new Date(localDay);
    if (granularity === "year") return Date.UTC(date.getUTCFullYear(), 0, 1);
    if (granularity === "month") return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
    const sinceMonday = (date.getUTCDay() + 6) % 7;
    return localDay - sinceMonday * MILLIS_PER_DAY;
  };

  const buckets = new Map<number, ActivityBucket>();
  for (let day = firstDay; day <= lastDay; day += MILLIS_PER_DAY) {
    const start = bucketStart(day);
    if (!buckets.has(start)) {
      buckets.set(start, { key: `${granularity}${start}`, start: start - offset, listeningMs: 0 });
    }
  }
  for (const day of activity) {
    const bucket = buckets.get(bucketStart(Math.max(firstDay, toLocalDay(day.dayStartMs))));
    if (bucket) bucket.listeningMs += day.listeningMs;
  }
  return [...buckets.values()];
}

export function countRangeDays(fromUnixMs: number, toUnixMs: number, activity: DailyListeningActivity[]): number {
  const from = fromUnixMs > 0 ? fromUnixMs : Math.min(toUnixMs, ...activity.map((day) => day.dayStartMs));
  const midnight = (value: number) => new Date(value).setHours(0, 0, 0, 0);
  return Math.max(1, Math.round((midnight(toUnixMs - 1) - midnight(from)) / MILLIS_PER_DAY) + 1);
}
