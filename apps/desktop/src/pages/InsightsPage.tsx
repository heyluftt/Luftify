import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnalyticsRangePicker } from "../features/analytics/AnalyticsRangePicker";
import {
  AnalyticsDisabledState,
  AnalyticsEmptyState,
  AnalyticsErrorState,
  AnalyticsLoadingState,
} from "../features/analytics/AnalyticsStates";
import { playAnalyticsTrack } from "../features/analytics/analyticsPlayback";
import { DEFAULT_ANALYTICS_RANGE } from "../features/analytics/analyticsRanges";
import type { AnalyticsRangeKey } from "../features/analytics/analyticsTypes";
import { artistRows, songRows } from "../features/analytics/insights/insightRows";
import { InsightsPeriod } from "../features/analytics/insights/InsightsPeriod";
import { InsightsRanking } from "../features/analytics/insights/InsightsRanking";
import { InsightsTime } from "../features/analytics/insights/InsightsTime";
import { sinceFirstDay } from "../features/analytics/insights/rangeDates";
import { useAnalyticsArtistDisplays } from "../features/analytics/useAnalyticsArtistDisplays";
import { useListeningDays } from "../features/analytics/useListeningDays";
import { useListeningOverview, usePreviousOverview } from "../features/analytics/useListeningOverview";
import { usePlaybackActions } from "../features/playback/usePlayback";
import { t } from "../i18n";
import { desktopApi } from "../services/desktopApi";

/** "Höranalyse": time, artists and songs of a range, side by side. */
export function InsightsPage() {
  const navigate = useNavigate();
  const { playContext, playUri } = usePlaybackActions();
  const [rangeKey, setRangeKey] = useState<AnalyticsRangeKey>(DEFAULT_ANALYTICS_RANGE);
  const [start, setStart] = useState<number>();
  const settings = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings });
  const analyticsEnabled = settings.data?.listeningAnalyticsEnabled ?? true;
  const { query, range } = useListeningOverview(rangeKey, analyticsEnabled, start);
  const firstDay = useListeningDays(analyticsEnabled).data?.find((day) => day.listeningMs > 0)?.dayStartMs;
  const settled = !query.isPlaceholderData;
  const previous = usePreviousOverview(rangeKey, analyticsEnabled && settled && Boolean(query.data), start);
  const overview = query.data;
  const artistDisplays = useAnalyticsArtistDisplays((overview?.topArtists ?? []).slice(0, 10), analyticsEnabled && Boolean(overview));
  const empty = Boolean(overview) && overview!.totalListeningMs <= 0 && overview!.topTracks.length === 0;

  return (
    <div className="page insights-page">
      <header className="page-heading split insights-heading">
        <div>
          <h1>{t("nav.insights")}</h1>
          {analyticsEnabled && <div className="insights-period">
            {rangeKey === "all" ? <p>{settled ? sinceFirstDay(overview) : ""}</p>
              : <InsightsPeriod rangeKey={rangeKey} request={range.request} start={start} firstDay={firstDay} onStart={setStart} />}
          </div>}
        </div>
        <AnalyticsRangePicker value={rangeKey} onChange={(key) => { setRangeKey(key); setStart(undefined); }} />
      </header>

      {!analyticsEnabled ? <AnalyticsDisabledState />
        : query.isLoading ? <AnalyticsLoadingState />
        : query.isError ? <AnalyticsErrorState retry={() => void query.refetch()} />
        : empty || !overview ? <AnalyticsEmptyState />
        : (
          <div className="insights-columns" key={overview.fromUnixMs}>
            <InsightsTime overview={overview} previous={settled ? previous.data ?? undefined : undefined} rangeKey={rangeKey} />
            <InsightsRanking kind="artists" title={t("analytics.artists")} empty={t("analytics.noArtists")}
              rows={artistRows(overview, artistDisplays, (uri) => navigate(`/artist/${encodeURIComponent(uri)}`))} />
            <InsightsRanking kind="songs" title={t("analytics.songs")} empty={t("analytics.noSongs")}
              rows={songRows(overview, (track) => playAnalyticsTrack(track, { playContext, playUri }))} />
          </div>
        )}
    </div>
  );
}
