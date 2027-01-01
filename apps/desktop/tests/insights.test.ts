import { describe, expect, it } from "vitest";
import { createAnalyticsRangeRequest, currentRangeStart, previousAnalyticsRangeRequest, shiftRangeStart } from "../src/features/analytics/analyticsRanges";
import { calendarBuckets, countRangeDays } from "../src/features/analytics/activityBuckets";
import { change, strongestDay } from "../src/features/analytics/insights/insightsData";

describe("insights", () => {
  it("compares with the same stretch one period earlier", () => {
    const now = new Date(2026, 9, 2, 14, 30);
    const month = previousAnalyticsRangeRequest("thisMonth", now)!;
    expect(new Date(month.fromUnixMs)).toEqual(new Date(2026, 8, 1));
    expect(new Date(month.toUnixMs)).toEqual(new Date(2026, 8, 2, 14, 30));
    const week = previousAnalyticsRangeRequest("sevenDays", now)!;
    expect(new Date(week.toUnixMs)).toEqual(new Date(2026, 8, 26));
    // March 31 compares with the last day of February, not March 3.
    const march = previousAnalyticsRangeRequest("thisMonth", new Date(2026, 2, 31, 9, 0))!;
    expect(new Date(march.toUnixMs)).toEqual(new Date(2026, 1, 28, 9, 0));
    expect(previousAnalyticsRangeRequest("all", now)).toBeNull();
  });

  it("steps back to whole periods and compares them with the whole one before", () => {
    const now = new Date(2027, 2, 1, 0, 30);
    const dates = (request: { fromUnixMs: number; toUnixMs: number } | null) => [new Date(request!.fromUnixMs), new Date(request!.toUnixMs)];
    const february = shiftRangeStart("thisMonth", currentRangeStart("thisMonth", now), -1);
    expect(dates(createAnalyticsRangeRequest("thisMonth", now, 10, february))).toEqual([new Date(2027, 1, 1), new Date(2027, 2, 1)]);
    expect(dates(previousAnalyticsRangeRequest("thisMonth", now, 10, february))).toEqual([new Date(2027, 0, 1), new Date(2027, 1, 1)]);
    const lastYear = shiftRangeStart("thisYear", currentRangeStart("thisYear", now), -1);
    expect(dates(previousAnalyticsRangeRequest("thisYear", now, 10, lastYear))).toEqual([new Date(2025, 0, 1), new Date(2026, 0, 1)]);
    const week = shiftRangeStart("sevenDays", currentRangeStart("sevenDays", now), -1);
    expect(dates(createAnalyticsRangeRequest("sevenDays", now, 10, week))).toEqual([new Date(2027, 1, 16), new Date(2027, 1, 23)]);
  });

  it("gives every past month its own days, also when the clocks change", () => {
    for (let month = 0; month < 12; month += 1) {
      const request = createAnalyticsRangeRequest("thisMonth", new Date(), 10, new Date(2026, month, 1).getTime());
      const activity = [{ dayStartMs: new Date(2026, month, 1).getTime(), listeningMs: 1_000, sessionCount: 1, playCount: 1 }];
      const days = new Date(2026, month + 1, 0).getDate();
      expect(countRangeDays(request.fromUnixMs, request.toUnixMs, activity)).toBe(days);
      const buckets = calendarBuckets(activity, request.fromUnixMs, request.toUnixMs, request.timezoneOffsetMinutes, "day");
      expect(buckets).toHaveLength(days);
      expect(buckets[0]!.listeningMs).toBe(1_000);
    }
  });

  it("finds the strongest day and reads changes", () => {
    const day = (date: number, minutes: number) => ({ dayStartMs: new Date(2026, 8, date).getTime(), listeningMs: minutes * 60_000, sessionCount: 1, playCount: 1 });
    expect(strongestDay([day(28, 10), day(29, 25), day(30, 5)])).toEqual(day(29, 25));
    expect(strongestDay([day(28, 0)])).toBeUndefined();
    expect(change(150, 100)).toBeCloseTo(0.5);
    expect(change(5, 0)).toBeUndefined();
  });
});
