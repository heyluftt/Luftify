import { ChevronDown } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { AlbumArt } from "../../../components/AlbumArt";
import { appLanguage, t } from "../../../i18n";
import type { RecapPeriod, RecapPreview } from "../recapTypes";
import { shortTime } from "./recapPageFormat";

const COLLAPSED = 4;
const TREND = new Intl.NumberFormat(appLanguage(), { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 0 });

export function RecapWeeks({ weeks, previews, isNew, onOpen }: {
  weeks: RecapPeriod[];
  previews: Map<string, RecapPreview>;
  isNew: (period: RecapPeriod) => boolean;
  onOpen: (period: RecapPeriod) => void;
}) {
  const [all, setAll] = useState(false);
  if (!weeks.length) return null;
  const max = Math.max(...weeks.map((week) => week.listeningMs));
  return (
    <section className="recap-section" aria-labelledby="recap-weeks-title">
      <h3 id="recap-weeks-title">{t("recap.page.group.weeks")}</h3>
      <ol className="recap-weeks">
        {(all ? weeks : weeks.slice(0, COLLAPSED)).map((week, index) => {
          const before = weeks[index + 1];
          const change = before && before.listeningMs > 0 ? week.listeningMs / before.listeningMs - 1 : undefined;
          const preview = previews.get(week.id);
          return <li key={week.id} style={{ "--i": Math.max(0, index - COLLAPSED) } as CSSProperties} data-more={index >= COLLAPSED || undefined}>
            <button type="button" className="recap-week" onClick={() => onOpen(week)}>
              <AlbumArt title={week.title} image={preview?.coverUris[0]} size="small" />
              <span className="recap-week-copy">
                <strong>{week.title}{isNew(week) && <em className="recap-new">{t("recap.page.new")}</em>}</strong>
                <small>{preview?.topArtistName ?? week.dates}</small>
              </span>
              <span className="recap-week-meter" aria-hidden="true"><i style={{ "--share": Math.max(.03, week.listeningMs / max) } as CSSProperties} /></span>
              <span className="recap-week-time">{shortTime(week.listeningMs)}</span>
              <span className="recap-week-trend" data-trend={change === undefined ? undefined : change > 0 ? "up" : "down"} title={t("recap.page.vsLastWeek")}>
                {change !== undefined && Math.abs(change) >= 0.01 ? TREND.format(change) : ""}
              </span>
            </button>
          </li>;
        })}
      </ol>
      {weeks.length > COLLAPSED && (
        <button type="button" className="text-button recap-more" aria-expanded={all} onClick={() => setAll((value) => !value)}>
          {t(all ? "recap.page.lessWeeks" : "recap.page.moreWeeks")}<ChevronDown size={15} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
