import { useDeferredValue, useMemo } from "react";
import type { DailyListeningActivity } from "../../analytics/analyticsTypes";
import type { RecapPeriod, RecapPreview } from "../recapTypes";
import { shownMonths, type RecapYear } from "./recapArchive";
import { RecapMoments } from "./RecapMoments";
import { RecapMonths } from "./RecapMonths";
import { RecapWeeks } from "./RecapWeeks";
import { RecapYearCalendar } from "./RecapYearCalendar";

export function RecapYearSection({ year, direction, days, previews, featured, isNew, onOpen }: {
  year: RecapYear;
  direction: "older" | "newer" | undefined;
  days: DailyListeningActivity[];
  previews: Map<string, RecapPreview>;
  featured: RecapPeriod;
  isNew: (period: RecapPeriod) => boolean;
  onOpen: (period: RecapPeriod) => void;
}) {
  const months = useMemo(() => shownMonths(year, days), [year, days]);
  const moments = [...(year.yearRecap ? [year.yearRecap] : []), ...year.seasons, ...year.milestones]
    .filter((period) => period.id !== featured.id);
  // erst banner und kalender, der rest direkt danach
  const rest = useDeferredValue(true, false);
  const shared = { previews, isNew, onOpen };
  return (
    <div className="recap-year" data-from={direction}>
      <RecapYearCalendar year={year.year} days={days} weeks={year.weeks} current={year.year === new Date().getFullYear()} onOpen={onOpen} />
      {rest && <>
        <RecapMonths year={year.year} months={months} days={days} {...shared} />
        <RecapMoments year={year.year} moments={moments} {...shared} />
        <RecapWeeks weeks={year.weeks} {...shared} />
      </>}
    </div>
  );
}
