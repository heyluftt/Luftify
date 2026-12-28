import { useMemo, useRef } from "react";
import { t } from "../../../i18n";
import { formatListeningTime } from "../../analytics/analyticsFormatting";
import type { DailyListeningActivity } from "../../analytics/analyticsTypes";
import type { RecapPeriod } from "../recapTypes";
import { heatmapWeeks, weekOf, yearStats } from "./recapArchive";
import { dayLabel, monthName } from "./recapPageFormat";

export function RecapYearCalendar({ year, days, weeks, current, onOpen }: {
  year: number;
  days: DailyListeningActivity[];
  weeks: RecapPeriod[];
  /** The year still runs: "so far" instead of a finished total. */
  current: boolean;
  onOpen: (period: RecapPeriod) => void;
}) {
  const grid = useMemo(() => heatmapWeeks(days, year), [days, year]);
  const stats = useMemo(() => yearStats(days, year), [days, year]);
  const readout = useRef<HTMLParagraphElement>(null);
  const busiest = stats.busiestDay;
  const facts = [
    { label: t(current ? "recap.page.year.timeSoFar" : "recap.page.year.time"), value: formatListeningTime(stats.listeningMs) },
    { label: t("recap.page.year.days"), value: t("recap.page.year.daysValue", { n: stats.activeDays }) },
    { label: t("recap.page.year.streak"), value: t("recap.page.year.daysValue", { n: stats.longestStreak }) },
    ...(busiest ? [{ label: `${t("recap.page.year.busiest")}, ${dayLabel(new Date(busiest.dayStartMs + 43_200_000))}`, value: formatListeningTime(busiest.listeningMs) }] : []),
  ];
  // direkt ins dom, sonst rendern bei jedem überfahrenen tag 370 kästchen neu
  const say = (target: EventTarget | null) => {
    if (readout.current) readout.current.textContent = (target instanceof HTMLElement && target.dataset.label) || t("recap.page.calendarHint");
  };

  return (
    <section className="recap-calendar" aria-label={t("recap.page.calendar")}>
      <dl className="recap-year-facts">
        {facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
      </dl>
      <div className="recap-heat-scroll">
        <div className="recap-heat" style={{ gridTemplateColumns: `repeat(${grid.length}, var(--heat-cell))` }}
          onPointerOver={(event) => say(event.target)} onPointerLeave={() => say(null)}
          onFocus={(event) => say(event.target)} onBlur={() => say(null)}>
          {grid.map((week, column) => {
            const firstOfMonth = week.find((cell) => !cell.outside && cell.date.getDate() === 1);
            return firstOfMonth
              ? <span key={`m${column}`} className="recap-heat-month" style={{ gridColumn: column + 1 }}>{monthName(firstOfMonth.date.getMonth(), "short")}</span>
              : null;
          })}
          {grid.flatMap((week, column) => week.map((cell, row) => {
            const props = { className: "recap-heat-cell", style: { gridColumn: column + 1, gridRow: row + 2 } };
            const key = `${column}-${row}`;
            if (cell.outside) return null;
            if (cell.future) return <span key={key} {...props} data-future />;
            const label = `${dayLabel(cell.date)} · ${cell.listeningMs ? formatListeningTime(cell.listeningMs) : t("recap.page.noMusic")}`;
            const recap = cell.listeningMs ? weekOf(cell.date, weeks) : undefined;
            return recap
              ? <button key={key} type="button" {...props} data-level={cell.level} data-label={label} aria-label={`${label}, ${recap.title}`} onClick={() => onOpen(recap)} />
              : <span key={key} {...props} data-level={cell.level} data-label={label} />;
          }))}
        </div>
      </div>
      <div className="recap-heat-foot">
        <p ref={readout}>{t("recap.page.calendarHint")}</p>
        <span className="recap-heat-legend" aria-hidden="true">
          {t("recap.page.less")}{[0, 1, 2, 3, 4].map((level) => <i key={level} data-level={level} />)}{t("recap.page.more")}
        </span>
      </div>
    </section>
  );
}
