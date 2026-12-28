import type { CSSProperties } from "react";
import { t, type MessageKey } from "../../../i18n";
import type { ActivityBucket, CalendarGranularity } from "../activityBuckets";
import { formatActivityLabel, formatActivityTick, formatListeningTime } from "../analyticsFormatting";
import { indexOfMax } from "./insightsData";

const LABELS: Record<CalendarGranularity, MessageKey> = {
  day: "analytics.activityChart",
  week: "analytics.activityChartWeekly",
  month: "analytics.activityChartMonthly",
  year: "analytics.activityChartYearly",
};
const MAX_TICKS = 7;

export function ActivityBars({ buckets, granularity, offset, onPoint }: {
  buckets: ActivityBucket[];
  granularity: CalendarGranularity;
  offset: number;
  onPoint: (bucket: ActivityBucket | undefined) => void;
}) {
  const best = indexOfMax(buckets.map((bucket) => bucket.listeningMs));
  const max = buckets[best]?.listeningMs ?? 0;
  if (max <= 0) return <p className="insights-empty">{t("analytics.activityEmpty")}</p>;
  const every = buckets.length <= 12 ? 1 : Math.ceil(buckets.length / MAX_TICKS);
  return (
    <figure className="insights-bars" style={{ "--count": buckets.length } as CSSProperties} data-dense={buckets.length > 40 || undefined}
      role="img" aria-label={t(LABELS[granularity])} onPointerLeave={() => onPoint(undefined)}>
      {buckets.map((bucket, index) => <span key={bucket.key} data-best={index === best || undefined} onPointerEnter={() => onPoint(bucket)}
        title={`${formatActivityLabel(bucket.start, granularity, offset)}: ${formatListeningTime(bucket.listeningMs)}`}>
        <i style={{ "--share": bucket.listeningMs / max, "--i": index } as CSSProperties} />
        <small>{index % every === 0 ? formatActivityTick(bucket.start, granularity, offset, buckets.length) : ""}</small>
      </span>)}
    </figure>
  );
}
