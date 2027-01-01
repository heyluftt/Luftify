import { appLanguage, t } from "../../../i18n";
import type { AnalyticsRangeKey, AnalyticsRangeRequest, ListeningOverview } from "../analyticsTypes";

/** "1. – 2. Oktober 2026", past ones "Dezember 2026" or "2026" */
export function rangeDates(rangeKey: AnalyticsRangeKey, { fromUnixMs, toUnixMs }: AnalyticsRangeRequest, past: boolean): string {
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(appLanguage(), options);
  if (past && rangeKey === "thisYear") return format({ year: "numeric" }).format(fromUnixMs);
  if (past && rangeKey === "thisMonth") return format({ month: "long", year: "numeric" }).format(fromUnixMs);
  return format({ day: "numeric", month: "long", year: "numeric" }).formatRange(fromUnixMs, toUnixMs - 1);
}

/** "Seit 8. August 2025" */
export function sinceFirstDay(overview: ListeningOverview | undefined): string {
  const first = Math.min(...(overview?.dailyActivity ?? []).map((day) => day.dayStartMs));
  if (!Number.isFinite(first)) return "";
  return t("analytics.since", { date: new Intl.DateTimeFormat(appLanguage(), { day: "numeric", month: "long", year: "numeric" }).format(first) });
}
