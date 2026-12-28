import { Disc3, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { StateView } from "../components/ui/StateView";
import { useAutoMixes } from "../features/discovery/autoMixes";
import { NEW_RELEASES_KEY, useHomeNewReleases } from "../features/home/useHomeNewReleases";
import { isUnheard, matchesFilter, releaseGroups, type ReleaseFilter } from "../features/releases/releaseGroups";
import { ReleaseTile } from "../features/releases/ReleaseTile";
import { useTasteHides } from "../features/taste/tasteHides";
import { t } from "../i18n";
import "../styles/pages/releases.css";

const FILTERS: ReleaseFilter[] = ["all", "albums", "singles", "unheard"];

export function ReleasesPage() {
  const client = useQueryClient();
  const query = useHomeNewReleases();
  const muted = useTasteHides((store) => store.artists);
  const unmute = useTasteHides((store) => store.unmute);
  const unheard = useAutoMixes((store) => store.unheard);
  const strangers = useMemo(() => new Set(unheard), [unheard]);
  const [filter, setFilter] = useState<ReleaseFilter>("all");
  const releases = query.data ?? [];
  const available = FILTERS.filter((entry) => entry === "all" || releases.some((release) => matchesFilter(release, entry, strangers)));
  const active = available.includes(filter) ? filter : "all";
  const groups = releaseGroups(releases.filter((release) => matchesFilter(release, active, strangers)));

  return <div className="page releases-page">
    <header className="page-heading">
      <h1>{t("releases.title")}</h1>
      {available.length > 2 && <div className="releases-filter" role="group" aria-label={t("releases.filter")}>
        {available.map((entry) => <button key={entry} type="button" className="ds-chip" aria-pressed={entry === active}
          onClick={() => setFilter(entry)}>{t(`releases.${entry}`)}</button>)}
      </div>}
    </header>
    {query.isError ? <StateView kind="error" icon={Disc3} title={t("releases.empty")} onRetry={() => void query.refetch()} />
      : !groups.length && !query.isFetching ? <StateView icon={Disc3} title={t("releases.empty")} />
        : groups.map((group) => <section key={group.title} className="section-block">
          <div className="section-title"><h2>{group.title}</h2></div>
          <div className="releases-grid">
            {group.releases.map((release) => <ReleaseTile key={release.uri} release={release} unheard={isUnheard(release, strangers)} />)}
          </div>
        </section>)}
    {muted.length > 0 && <section className="releases-muted">
      <h2>{t("releases.muted")}</h2>
      {muted.map(({ uri, name }) => <button key={uri} type="button" className="ds-chip"
        aria-label={t("releases.unmute", { artist: name })} title={t("releases.unmute", { artist: name })}
        onClick={() => { unmute(uri); void client.invalidateQueries({ queryKey: NEW_RELEASES_KEY }); }}>
        {name}<X size={13} aria-hidden="true" />
      </button>)}
    </section>}
  </div>;
}
