import type { EntitySummary } from "@luft/protocol-types";
import { useNavigate } from "react-router-dom";
import { useFittedRows } from "../../../components/ui/fittedRows";
import { MediaTile } from "../../../components/ui/MediaTile";
import { t } from "../../../i18n";

export function RelatedArtists({ artists }: { artists: EntitySummary[] }) {
  const navigate = useNavigate();
  const { ref, shown, more, open, toggle } = useFittedRows(artists, 1);
  if (artists.length === 0) return null;
  return (
    <section className="section-block">
      <div className="section-title">
        <h2>{t("artist.related")}</h2>
        {more && (
          <button type="button" className="section-more" aria-expanded={open} onClick={toggle}>
            {open ? t("artist.showLess") : t("artist.showAll", { n: artists.length })}
          </button>
        )}
      </div>
      <div ref={ref} className="ds-grid is-round">
        {shown.map((artist) => (
          <MediaTile
            key={artist.uri}
            round
            title={artist.name}
            image={artist.coverUri}
            openLabel={t("artist.open", { name: artist.name })}
            onOpen={() => navigate(`/artist/${encodeURIComponent(artist.uri)}`, { state: artist })}
          />
        ))}
      </div>
    </section>
  );
}
