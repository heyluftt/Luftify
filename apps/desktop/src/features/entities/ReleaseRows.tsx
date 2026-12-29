import type { ArtistRelease } from "@luft/protocol-types";
import type { CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { useFittedRows } from "../../components/ui/fittedRows";
import { MediaTile } from "../../components/ui/MediaTile";
import { t } from "../../i18n";
import { usePlaybackActions } from "../playback/usePlayback";
import { releaseTypeLabel, releaseYear } from "./releaseText";

interface ReleaseRowsProps {
  title: string;
  releases: ArtistRelease[];
  /** Rows before "show all". */
  rows?: number;
  /** Smaller covers with the year above the first one of each year. */
  years?: boolean;
  /** Name who made it instead of what it is. */
  showArtist?: boolean;
  count?: boolean;
}

export function ReleaseRows({ title, releases, rows = 2, years = false, showArtist = false, count = true }: ReleaseRowsProps) {
  const navigate = useNavigate();
  const { playUri } = usePlaybackActions();
  const { ref, shown, more, open, toggle } = useFittedRows(releases, rows);
  if (releases.length === 0) return null;

  const detail = (release: ArtistRelease) => {
    const what = showArtist ? release.artists?.map((artist) => artist.name).join(", ") : releaseTypeLabel(release.releaseType);
    return [years ? undefined : releaseYear(release), what].filter(Boolean).join(" · ");
  };

  return (
    <section className="section-block release-rows">
      <div className="section-title">
        <h2>{title}{count && <span className="count-label">{releases.length}</span>}</h2>
        {more && (
          <button type="button" className="section-more" aria-expanded={open} onClick={toggle}>
            {open ? t("artist.showLess") : t("artist.showAll", { n: releases.length })}
          </button>
        )}
      </div>
      <div ref={ref} className={years ? "ds-grid release-years" : "ds-grid"}>
        {shown.map((release, index) => {
          const year = releaseYear(release);
          const tile = (
            <MediaTile
              key={release.uri}
              title={release.name}
              subtitle={detail(release)}
              image={release.coverUri}
              style={{ "--lively-order": Math.min(index, 8) } as CSSProperties}
              openLabel={t("artist.open", { name: release.name })}
              playLabel={t("entity.playName", { name: release.name })}
              onOpen={() => navigate(`/album/${encodeURIComponent(release.uri)}`, { state: release })}
              onPlay={() => playUri(release.uri)}
            />
          );
          if (!years) return tile;
          const previous = shown[index - 1];
          const first = !previous || releaseYear(previous) !== year;
          return (
            <div key={release.uri} className="release-year">
              <span aria-hidden={!first || undefined}>{first ? year : ""}</span>
              {tile}
            </div>
          );
        })}
      </div>
    </section>
  );
}
