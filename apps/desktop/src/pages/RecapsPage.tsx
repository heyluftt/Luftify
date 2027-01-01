import { Gift } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { StateView } from "../components/ui/StateView";
import { t } from "../i18n";
import { AnalyticsDisabledState } from "../features/analytics/AnalyticsStates";
import { periodYear, recapYears } from "../features/recap/page/recapArchive";
import { RecapHero } from "../features/recap/page/RecapHero";
import { RecapYearSection } from "../features/recap/page/RecapYearSection";
import { featuredRecap } from "../features/recap/recapPeriods";
import { useRecapStore } from "../features/recap/recapStore";
import type { RecapPeriod } from "../features/recap/recapTypes";
import { useRecapLook } from "../features/recap/useRecapLook";
import { useRecapCatalog, useRecapPreviews } from "../features/recap/useRecaps";
import "../styles/pages/recaps.css";

const PATIENCE_MS = 1_500;

export function RecapsPage() {
  const { periods, seen, query, days, enabled } = useRecapCatalog();
  const { previews, settled } = useRecapPreviews(periods);
  const open = useRecapStore((store) => store.open);
  const isNew = (period: RecapPeriod) => period.fresh && !seen.has(period.id);
  const years = useMemo(() => recapYears(periods, days ?? []), [periods, days]);
  const featured = featuredRecap(periods, seen);
  const look = useRecapLook(featured && previews.get(featured.id)?.coverUris[0]);
  const [patient, setPatient] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setPatient(false), PATIENCE_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const ready = query.isSuccess && (!periods.length || !patient || (settled && look.ready));
  const [chosen, setChosen] = useState<{ year: number; from: "older" | "newer" }>();
  // stays when the banner moves on after watching
  const [opening, setOpening] = useState<number>();
  if (opening === undefined && featured) setOpening(periodYear(featured));
  const year = years.find((entry) => entry.year === (chosen?.year ?? opening)) ?? years[0];

  let content: ReactNode;
  if (!enabled) {
    content = <AnalyticsDisabledState />;
  } else if (query.isError) {
    content = (
      <StateView kind="error" icon={Gift} title={t("recap.page.unavailable")} onRetry={() => void query.refetch()} />
    );
  } else if (!ready) {
    content = <div className="recaps-loading" role="status" aria-label={t("recap.story.loading")} />;
  } else if (!featured || !year) {
    content = (
      <StateView icon={Gift} title={t("recap.page.emptyTitle")} detail={t("recap.page.emptyBody")} />
    );
  } else {
    content = (
      <div className="recaps-content">
        <RecapHero period={featured} preview={previews.get(featured.id)} days={days ?? []} isNew={isNew(featured)}
          others={periods.filter((period) => isNew(period) && period !== featured)} onOpen={open} />
        <div className="recaps-years" role="tablist" aria-label={t("recap.page.years")}>
          {years.map((entry) => <button key={entry.year} type="button" role="tab" aria-selected={entry === year}
            onClick={() => setChosen({ year: entry.year, from: entry.year < year.year ? "older" : "newer" })}>{entry.year}</button>)}
        </div>
        <RecapYearSection key={year.year} year={year} direction={chosen?.from} days={days ?? []} previews={previews} featured={featured} isNew={isNew} onOpen={open} />
      </div>
    );
  }

  return (
    <div className="page recaps-page">
      <header className="page-heading">
        <h1>{t("nav.recaps")}</h1>
      </header>
      {content}
    </div>
  );
}
