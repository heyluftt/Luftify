import { useMemo, useState, type ReactNode } from "react";
import { t, type MessageKey } from "../../../i18n";
import { activityGranularity, calendarBuckets, countRangeDays, type ActivityBucket } from "../activityBuckets";
import { formatActivityLabel, formatCount, formatHour, formatListeningTime, formatLongDay } from "../analyticsFormatting";
import type { AnalyticsRangeKey, ListeningOverview } from "../analyticsTypes";
import { peakDaypart } from "../peakDaypart";
import { ActivityBars } from "./ActivityBars";
import { BigTime } from "./BigTime";
import { ChangeChip } from "./ChangeChip";
import { change, strongestDay } from "./insightsData";

const COMPARED: Record<AnalyticsRangeKey, MessageKey | undefined> = {
  sevenDays: "analytics.vs.sevenDays",
  thisMonth: "analytics.vs.thisMonth",
  thisYear: "analytics.vs.thisYear",
  all: undefined,
};
const HOUR_MS = 3_600_000;

/** First column: how long, when and how much. */
export function InsightsTime({ overview, previous, rangeKey }: {
  overview: ListeningOverview;
  previous: ListeningOverview | undefined;
  rangeKey: AnalyticsRangeKey;
}) {
  const [pointed, setPointed] = useState<ActivityBucket>();
  const offset = -new Date(overview.toUnixMs).getTimezoneOffset();
  const days = countRangeDays(overview.fromUnixMs, overview.toUnixMs, overview.dailyActivity);
  const granularity = activityGranularity(days);
  const buckets = useMemo(
    () => calendarBuckets(overview.dailyActivity, overview.fromUnixMs, overview.toUnixMs, offset, granularity),
    [granularity, offset, overview],
  );
  const versus = COMPARED[rangeKey] ? t(COMPARED[rangeKey]) : "";
  const total = overview.totalListeningMs;
  const hours = Math.floor(total / HOUR_MS);
  const totalChange = change(total, previous?.totalListeningMs);
  const active = overview.behavior.activeDayCount;
  const best = strongestDay(overview.dailyActivity);
  const peak = peakDaypart(overview.hourlyActivity ?? []);
  const counts = [
    { label: t("analytics.plays"), value: overview.qualifiedPlayCount, before: previous?.qualifiedPlayCount },
    { label: t("analytics.songs"), value: overview.uniqueTrackCount, before: previous?.uniqueTrackCount },
    { label: t("analytics.artists"), value: overview.uniqueArtistCount, before: previous?.uniqueArtistCount },
  ];

  return (
    <section className="insights-column insights-clock" aria-labelledby="insights-time-title">
      <header className="insights-column-head"><h2 id="insights-time-title">{t("analytics.listeningTime")}</h2></header>
      <div className="insights-course">
        <strong className="insights-total" title={formatListeningTime(total)}>
          {hours >= 10 ? <span className="insights-time"><span>{formatCount(hours)}</span><small>{t("analytics.hours")}</small></span> : <BigTime ms={total} />}
        </strong>
        <p className="insights-total-note">
          {pointed ? <>{formatActivityLabel(pointed.start, granularity, offset)}<b>{formatListeningTime(pointed.listeningMs)}</b></>
            : totalChange === undefined ? (active === 1 ? t("analytics.day") : t("analytics.days", { n: formatCount(active) }))
              : <><ChangeChip value={totalChange} label={versus} />{versus}</>}
        </p>
        <ActivityBars buckets={buckets} granularity={granularity} offset={offset} onPoint={setPointed} />
      </div>
      <div className="insights-figures">
        <dl className="insights-counts">
          {counts.map((count) => <div key={count.label}>
            <dt>{count.label}</dt>
            <dd>{formatCount(count.value)}<ChangeChip value={change(count.value, count.before)} label={versus} /></dd>
          </div>)}
        </dl>
        <dl className="insights-facts">
          <Fact label={t("analytics.perDay")} detail={t("analytics.activeDaysOf", { n: formatCount(active), total: formatCount(Math.max(days, active)) })}
            value={<BigTime ms={total / days} />} />
          {best && <Fact label={t("analytics.strongestDay")} detail={formatLongDay(best.dayStartMs, offset, rangeKey === "all")} value={<BigTime ms={best.listeningMs} />} />}
          {peak && <Fact label={t("analytics.mostly")} detail={t(`analytics.daypart.${peak.daypart}`)} value={formatHour(peak.hour)} />}
        </dl>
      </div>
    </section>
  );
}

function Fact({ label, detail, value }: { label: string; detail: string; value: ReactNode }) {
  return <div><dt>{label}<small>{detail}</small></dt><dd>{value}</dd></div>;
}
