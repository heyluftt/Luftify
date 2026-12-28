import { AlbumArt } from "../../../components/AlbumArt";
import { t } from "../../../i18n";
import { formatRecapDate } from "../recapFormat";
import { recapKindIcon } from "../recapKindIcon";
import type { RecapPeriod, RecapPreview } from "../recapTypes";
import { shortTime } from "./recapPageFormat";

export function RecapMoments({ year, moments, previews, isNew, onOpen }: {
  year: number;
  moments: RecapPeriod[];
  previews: Map<string, RecapPreview>;
  isNew: (period: RecapPeriod) => boolean;
  onOpen: (period: RecapPeriod) => void;
}) {
  if (!moments.length) return null;
  return <section className="recap-section" aria-labelledby={`recap-moments-${year}`}>
    <h3 id={`recap-moments-${year}`}>{t("recap.page.highlights")}</h3>
    <div className="recap-moments">
      {moments.map((period) => {
        const Icon = recapKindIcon(period);
        const preview = previews.get(period.id);
        return <button key={period.id} type="button" className="recap-moment" onClick={() => onOpen(period)}>
          <span className="recap-moment-art">
            <AlbumArt title={period.title} image={preview?.coverUris[0]} size="medium" />
            <i aria-hidden="true"><Icon size={14} /></i>
          </span>
          <span className="recap-moment-copy">
            <strong>{period.title}{isNew(period) && <em className="recap-new">{t("recap.page.new")}</em>}</strong>
            <small>{period.kind === "milestone"
              ? t("recap.page.reached", { date: formatRecapDate(period.toMs - 1) })
              : [shortTime(period.listeningMs), preview?.topArtistName].filter(Boolean).join(" · ")}</small>
          </span>
        </button>;
      })}
    </div>
  </section>;
}
