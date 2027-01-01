import { ChevronLeft, ChevronRight } from "lucide-react";
import { t } from "../../../i18n";
import { currentRangeStart, shiftRangeStart } from "../analyticsRanges";
import type { AnalyticsRangeKey, AnalyticsRangeRequest } from "../analyticsTypes";
import { rangeDates } from "./rangeDates";

/** no `start` = the running period */
export function InsightsPeriod({ rangeKey, request, start, firstDay, onStart }: {
  rangeKey: AnalyticsRangeKey;
  request: AnalyticsRangeRequest;
  start: number | undefined;
  firstDay: number | undefined;
  onStart: (start: number | undefined) => void;
}) {
  const from = request.fromUnixMs;
  const forward = () => {
    const next = shiftRangeStart(rangeKey, from, 1);
    onStart(next < currentRangeStart(rangeKey) ? next : undefined);
  };
  return <>
    <button type="button" className="icon-button" aria-label={t("analytics.earlier")} title={t("analytics.earlier")}
      disabled={firstDay !== undefined && firstDay >= from} onClick={() => onStart(shiftRangeStart(rangeKey, from, -1))}>
      <ChevronLeft size={15} aria-hidden="true" />
    </button>
    <button type="button" className="icon-button" aria-label={t("analytics.later")} title={t("analytics.later")}
      disabled={start === undefined} onClick={forward}>
      <ChevronRight size={15} aria-hidden="true" />
    </button>
    <p aria-live="polite">{rangeDates(rangeKey, request, start !== undefined)}</p>
  </>;
}
