import { Play } from "lucide-react";
import { useMemo } from "react";
import { t } from "../../../i18n";
import type { DailyListeningActivity } from "../../analytics/analyticsTypes";
import { formatListeningTime } from "../../analytics/analyticsFormatting";
import { RecapCoverStack } from "../RecapCovers";
import { recapCount } from "../recapFormat";
import type { RecapPeriod, RecapPreview } from "../recapTypes";
import { useRecapLook } from "../useRecapLook";
import { PeriodBars } from "./PeriodBars";
import { barLevels } from "./barLevels";

export function RecapHero({ period, preview, days, isNew, others, onOpen }: {
  period: RecapPeriod;
  preview: RecapPreview | undefined;
  days: DailyListeningActivity[];
  isNew: boolean;
  /** Other new recaps, newest first. */
  others: RecapPeriod[];
  onOpen: (period: RecapPeriod) => void;
}) {
  const covers = preview?.coverUris ?? [];
  const { look, style } = useRecapLook(covers[0]);
  const bars = useMemo(() => barLevels(days, period.fromMs, period.toMs), [days, period.fromMs, period.toMs]);
  const { topArtistName: artist, topTrackTitle: track } = preview ?? {};
  return (
    <section className="recap-hero" style={style} aria-labelledby="recap-hero-title">
      {look.wash && <img className="recap-hero-wash" src={look.wash} alt="" aria-hidden="true" />}
      <PeriodBars bars={bars} className="recap-hero-bars" />
      <div className="recap-hero-copy">
        <p className="recap-hero-dates">
          {isNew && <b>{t("recap.page.new")}</b>}
          {period.dates}{period.provisional ? ` · ${t("recap.page.provisional")}` : ""}
        </p>
        <h2 id="recap-hero-title">{period.title}</h2>
        <p className="recap-hero-facts">
          <strong>{formatListeningTime(period.listeningMs)}</strong>
          <strong>{period.playCount === 1 ? t("recap.page.playsOne") : t("recap.page.plays", { plays: recapCount(period.playCount) })}</strong>
        </p>
        {artist && <p className="recap-hero-taste">{track ? t("recap.page.taste", { artist, track }) : t("recap.page.mostly", { name: artist })}</p>}
        <div className="recap-hero-actions">
          <button type="button" className="recap-hero-watch" onClick={() => onOpen(period)}>
            <Play size={16} fill="currentColor" aria-hidden="true" />{t("recap.page.watch")}
          </button>
          {others.length > 0 && <div className="recap-hero-more">
            <span>{t("recap.page.alsoNew")}</span>
            {others.slice(0, 2).map((other) => <button key={other.id} type="button" onClick={() => onOpen(other)}>{other.title}</button>)}
          </div>}
        </div>
      </div>
      <button type="button" className="recap-hero-covers" onClick={() => onOpen(period)} tabIndex={-1} aria-hidden="true">
        <RecapCoverStack covers={covers} title={period.title} />
      </button>
    </section>
  );
}
