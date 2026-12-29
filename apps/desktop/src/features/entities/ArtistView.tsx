import { t } from "../../i18n";
import { useQuery } from "@tanstack/react-query";
import { TrackColumns } from "../../components/TrackColumns";
import { desktopApi } from "../../services/desktopApi";
import { usePlaybackActions, usePlaybackConnected } from "../playback/usePlayback";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { playLibraryContext, playLibraryTrack } from "./entityPlayback";
import { useArtistOverview } from "./catalogExtras";
import { ArtistAbout } from "./artist/ArtistAbout";
import { ArtistDiscographyNotice } from "./artist/ArtistDiscographyNotice";
import { ArtistHero } from "./artist/ArtistHero";
import { ArtistProfileStatus } from "./artist/ArtistProfileStatus";
import { RelatedArtists } from "./artist/RelatedArtists";
import {
  artistDiscographyIssues,
  artistProfilePartialKind,
  ARTIST_PROFILE_QUERY_VERSION,
  hasArtistContent,
  normalizeArtistDetails,
} from "./artist/artistProfileModel";
import { ReleaseRows } from "./ReleaseRows";
import { newestRelease } from "./releaseText";
import { ShuffleButton } from "./ShuffleButton";
import type { EntityViewProps } from "./entityTypes";

export function ArtistView({ uri, summary }: EntityViewProps) {
  const connected = usePlaybackConnected();
  const playback = usePlaybackActions();
  const { localReady: librespotReady, engineReady, mockMode } = usePlaybackEngine();
  const mode = librespotReady ? "librespot" : "desktop";

  const query = useQuery({
    queryKey: ["artist-profile", ARTIST_PROFILE_QUERY_VERSION, mode, uri],
    queryFn: async () =>
      normalizeArtistDetails(await desktopApi.artist(uri), uri),
    enabled: engineReady,
    staleTime: 10 * 60_000,
    gcTime: 60 * 60_000,
    retry: 1,
    retryDelay: 350,
  });
  const { data: overview, isPending: overviewPending } = useArtistOverview(uri, engineReady);
  const details = query.data;
  const name = details?.name || summary?.name || t("artist.fallbackName");
  const image = details?.imageUri || summary?.coverUri;
  const tracks = overview?.popularTracks.length ? overview.popularTracks : details?.popularTracks ?? [];
  const contextUri = details?.uri || uri;
  const partialKind = details && tracks.length === 0 ? artistProfilePartialKind(details) : undefined;
  const retry = () => void query.refetch();

  return (
    <div className="artist-page">
      <ArtistHero
        name={name}
        image={image}
        header={overview?.headerUri}
        pending={overviewPending}
        listeners={overview?.monthlyListeners}
        latest={details && newestRelease(details.albums, details.singles)}
        onPlay={tracks.length > 0 && (connected || mockMode)
          ? () => playLibraryContext(contextUri, tracks, playback, mode)
          : undefined}
        actions={connected && librespotReady && <ShuffleButton uri={contextUri} name={name} tracks={tracks} />}
      />

      {query.isError && !details && <ArtistProfileStatus kind="error" onRetry={retry} />}
      {partialKind && <ArtistProfileStatus kind={partialKind} onRetry={retry} />}
      {details && <ArtistDiscographyNotice issues={artistDiscographyIssues(details)} onRetry={retry} />}

      {tracks.length > 0 && (
        <section className="section-block">
          <div className="section-title">
            <h2>{t("artist.popular")}</h2>
          </div>
          <TrackColumns
            tracks={tracks.slice(0, 10)}
            showAlbum={false}
            onPlay={(trackUri) => playLibraryTrack({ uri: trackUri }, playback, { uri: contextUri, tracks }, mode)}
            onQueue={(trackUri) => void desktopApi.addToQueue(trackUri, tracks.find((track) => track.uri === trackUri))}
          />
        </section>
      )}

      {details ? (
        <>
          <ReleaseRows title={t("artist.albums")} releases={details.albums} />
          <ReleaseRows title={t("artist.singles")} releases={details.singles} years />
          <ReleaseRows title={t("artist.compilations")} releases={details.compilations} rows={1} />
        </>
      ) : !query.isError && (
        <div className="list-skeleton artist-skeleton" role="status" aria-label={t(engineReady ? "artist.status.loading" : "artist.status.connecting")} />
      )}

      {overview && (
        <>
          <ReleaseRows title={t("artist.appearsOn")} releases={overview.appearsOn} rows={1} showArtist count={false} />
          <ArtistAbout name={name} image={image} overview={overview} />
          <RelatedArtists artists={overview.relatedArtists} />
        </>
      )}

      {details && !hasArtistContent(details) && tracks.length === 0 && (
        <section className="ds-state artist-profile-empty">
          <h2>{t("artist.empty")}</h2>
        </section>
      )}
    </div>
  );
}
