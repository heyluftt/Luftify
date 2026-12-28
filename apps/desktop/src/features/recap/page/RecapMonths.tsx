import { MediaTile } from "../../../components/ui/MediaTile";
import { t } from "../../../i18n";
import type { DailyListeningActivity } from "../../analytics/analyticsTypes";
import type { RecapPeriod, RecapPreview } from "../recapTypes";
import { PeriodBars } from "./PeriodBars";
import { barLevels } from "./barLevels";
import type { RecapMonth } from "./recapArchive";
import { monthName, shortTime } from "./recapPageFormat";

export function RecapMonths({ year, months, days, previews, isNew, onOpen }: {
  year: number;
  months: RecapMonth[];
  days: DailyListeningActivity[];
  previews: Map<string, RecapPreview>;
  isNew: (period: RecapPeriod) => boolean;
  onOpen: (period: RecapPeriod) => void;
}) {
  if (!months.length) return null;
  return <section className="recap-section" aria-labelledby={`recap-months-${year}`}>
    <h3 id={`recap-months-${year}`}>{t("recap.page.months")}</h3>
    <div className="recap-months">
      {months.map(({ month, period, running, listeningMs }) => {
        const name = monthName(month);
        if (!period) return <div key={month} className="ds-tile recap-month-open" data-running={running || undefined}>
          <span className="recap-month-blank">
            <PeriodBars className="recap-month-bars" bars={barLevels(days, new Date(year, month, 1).getTime(), new Date(year, month + 1, 1).getTime(), 31)} />
          </span>
          <span className="ds-tile-copy">
            <span className="ds-tile-title">{name}</span>
            <span className="ds-tile-sub">{running ? t("recap.page.running", { time: shortTime(listeningMs) }) : listeningMs > 0 ? t("recap.page.quiet") : t("recap.page.noMusic")}</span>
          </span>
        </div>;
        const preview = previews.get(period.id);
        return <MediaTile key={month} title={name} image={preview?.coverUris[0]}
          subtitle={[shortTime(period.listeningMs), preview?.topArtistName].filter(Boolean).join(" · ")}
          badge={isNew(period) ? t("recap.page.new") : undefined}
          openLabel={t("recap.page.watchNamed", { title: period.title })} onOpen={() => onOpen(period)} />;
      })}
    </div>
  </section>;
}
