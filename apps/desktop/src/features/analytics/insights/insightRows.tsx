import { UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { AlbumArt } from "../../../components/AlbumArt";
import { t } from "../../../i18n";
import { joinCreatorNames } from "../analyticsFormatting";
import type { AnalyticsTrack, ListeningOverview } from "../analyticsTypes";
import { analyticsArtistDisplayKey, type AnalyticsArtistDisplay } from "../useAnalyticsArtistDisplays";

export interface InsightRow {
  key: string;
  title: string;
  subtitle?: string;
  listeningMs: number;
  art: (size: "small" | "large") => ReactNode;
  action: string;
  onSelect?: () => void;
}

export function artistRows(overview: ListeningOverview, displays: ReadonlyMap<string, AnalyticsArtistDisplay>, open: (uri: string) => void): InsightRow[] {
  return overview.topArtists.map((entry, index) => {
    const display = displays.get(analyticsArtistDisplayKey(entry.creator));
    const uri = display?.uri ?? entry.creator.uri;
    return {
      key: `${entry.creator.uri ?? entry.creator.name}-${index}`,
      title: entry.creator.name,
      listeningMs: entry.listeningMs,
      art: (size) => display?.imageUri
        ? <AlbumArt title={entry.creator.name} image={display.imageUri} size={size} priority={size === "large"} />
        : <span className="insights-no-face"><UserRound size={size === "large" ? 64 : 18} aria-hidden="true" /></span>,
      action: t("analytics.openArtist", { name: entry.creator.name }),
      ...(uri ? { onSelect: () => open(uri) } : {}),
    };
  });
}

export function songRows(overview: ListeningOverview, play: (track: AnalyticsTrack) => void): InsightRow[] {
  return overview.topTracks.map(({ track, listeningMs }) => ({
    key: track.uri,
    title: track.title,
    subtitle: joinCreatorNames(track.creators),
    listeningMs,
    art: (size) => <AlbumArt title={track.title} image={track.coverUri ?? undefined} size={size} priority={size === "large"} />,
    action: t("analytics.playTrack", { title: track.title }),
    onSelect: () => play(track),
  }));
}
