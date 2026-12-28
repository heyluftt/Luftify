import type { ArtistRelease } from "@luft/protocol-types";
import { ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { t } from "../../i18n";
import { useAutoMixes } from "../discovery/autoMixes";
import { isUnheard } from "./releaseGroups";
import { ReleaseTile } from "./ReleaseTile";

const ON_HOME = 12;

export function ReleaseShelf({ releases, onShowAll }: { releases: ArtistRelease[]; onShowAll: () => void }) {
  const unheard = useAutoMixes((store) => store.unheard);
  const strangers = useMemo(() => new Set(unheard), [unheard]);
  if (!releases.length) return null;
  return <section className="section-block home-playlist-section">
    <div className="section-title">
      <h2>{t("releases.title")}</h2>
      <button type="button" className="text-button" onClick={onShowAll}>{t("releases.showAll")}<ChevronRight size={15} /></button>
    </div>
    <div className="ds-shelf">
      {releases.slice(0, ON_HOME).map((release) =>
        <ReleaseTile key={release.uri} release={release} unheard={isUnheard(release, strangers)} />)}
    </div>
  </section>;
}
