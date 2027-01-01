import { t, type MessageKey } from "../../i18n";
import type {
  AnalyticsRange,
  AnalyticsRangeKey,
  AnalyticsRangeRequest,
} from "./analyticsTypes";

export const ANALYTICS_RANGES: ReadonlyArray<{
  key: AnalyticsRangeKey;
  labelKey: MessageKey;
}> = [
  { key: "sevenDays", labelKey: "analytics.range.sevenDays" },
  { key: "thisMonth", labelKey: "analytics.range.thisMonth" },
  { key: "thisYear", labelKey: "analytics.range.thisYear" },
  { key: "all", labelKey: "analytics.range.all" },
];

export const DEFAULT_ANALYTICS_RANGE: AnalyticsRangeKey = "thisMonth";

export function createAnalyticsRange(
  key: AnalyticsRangeKey,
  now = new Date(),
  limit = 10,
  start?: number,
): AnalyticsRange {
  const descriptor = ANALYTICS_RANGES.find((range) => range.key === key)
    ?? ANALYTICS_RANGES.find((range) => range.key === DEFAULT_ANALYTICS_RANGE)!;
  return {
    key: descriptor.key,
    label: t(descriptor.labelKey),
    request: createAnalyticsRangeRequest(descriptor.key, now, limit, start),
  };
}

/** with `start` a whole past period, else until now */
export function createAnalyticsRangeRequest(
  key: AnalyticsRangeKey,
  now = new Date(),
  limit = 10,
  start?: number,
): AnalyticsRangeRequest {
  const end = start === undefined ? now.getTime() : shiftRangeStart(key, start, 1);
  return {
    fromUnixMs: start ?? currentRangeStart(key, now),
    toUnixMs: end,
    limit,
    timezoneOffsetMinutes: -new Date(end).getTimezoneOffset(),
  };
}

export function currentRangeStart(key: AnalyticsRangeKey, now = new Date()): number {
  const [year, month, day] = [now.getFullYear(), now.getMonth(), now.getDate()];
  switch (key) {
    case "sevenDays": return new Date(year, month, day - 6).getTime();
    case "thisMonth": return new Date(year, month, 1).getTime();
    case "thisYear": return new Date(year, 0, 1).getTime();
    case "all": return 0;
  }
}

export function shiftRangeStart(key: AnalyticsRangeKey, start: number, steps: number): number {
  const date = new Date(start);
  if (key === "sevenDays") date.setDate(date.getDate() + 7 * steps);
  else if (key === "thisMonth") date.setMonth(date.getMonth() + steps);
  else if (key === "thisYear") date.setFullYear(date.getFullYear() + steps);
  return date.getTime();
}

/**
 * The same stretch one period earlier, for "more than before": the 7
 * days before, last month or last year up to the
 * same day. "All" has nothing before it.
 */
export function previousAnalyticsRangeRequest(
  key: AnalyticsRangeKey,
  now = new Date(),
  limit = 10,
  start?: number,
): AnalyticsRangeRequest | null {
  if (key === "all") return null;
  if (start !== undefined) return createAnalyticsRangeRequest(key, now, limit, shiftRangeStart(key, start, -1));
  const current = createAnalyticsRangeRequest(key, now, limit);
  let from: Date;
  let to: Date;
  if (key === "thisMonth") {
    from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const sameDay = Math.min(now.getDate(), new Date(now.getFullYear(), now.getMonth(), 0).getDate());
    to = new Date(now.getFullYear(), now.getMonth() - 1, sameDay, now.getHours(), now.getMinutes());
  } else if (key === "thisYear") {
    from = new Date(now.getFullYear() - 1, 0, 1);
    to = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  } else {
    const span = current.toUnixMs - current.fromUnixMs;
    from = new Date(current.fromUnixMs - span);
    to = new Date(current.fromUnixMs);
  }
  return { ...current, fromUnixMs: from.getTime(), toUnixMs: to.getTime() };
}
