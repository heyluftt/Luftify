import type { ArtistRelease } from "@luft/protocol-types";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { useMemo, useRef } from "react";
import { AlbumArt } from "../../components/AlbumArt";
import { ArtistLinks } from "../../components/entity/ArtistLinks";
import { EntityHeroWash } from "../../components/entity/EntityHeroWash";
import { LoadMore } from "../../components/entity/LoadMore";
import { FitTitle } from "../../components/ui/FitTitle";
import { StateView } from "../../components/ui/StateView";
import { TrackList } from "../../components/TrackList";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import { formatListeningTime } from "../analytics/analyticsFormatting";
import { formatTrackCount } from "../library/libraryPresentation";
import { AddToRoomButton } from "../listen-together/AddToRoomButton";
import { useCoverArrival } from "../motion/coverOpen";
import { nextPageOffset } from "../pagination";
import { usePlaybackActions } from "../playback/usePlayback";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { useCoverTint } from "../theme/useCoverTint";
import { useAlbumExtras, withPlayCounts } from "./catalogExtras";
import { combineAlbumPages } from "./entityPagination";
import { playLibraryContext } from "./entityPlayback";
import type { EntityViewProps } from "./entityTypes";
import { ReleaseRows } from "./ReleaseRows";
import { releaseDateText, releaseTypeLabel } from "./releaseText";
import { ShuffleButton } from "./ShuffleButton";

export function AlbumView({ uri, summary }: EntityViewProps) {
  const cover = useRef<HTMLDivElement>(null);
  useCoverArrival(cover);
  const { playContext, playUri } = usePlaybackActions();
  const { localReady: librespotReady, engineReady } = usePlaybackEngine();
  const query = useInfiniteQuery({
    queryKey: ["album", librespotReady ? "librespot" : "desktop", uri],
    queryFn: ({ pageParam }) =>
      desktopApi.album(uri, { offset: pageParam, limit: 50 }),
    initialPageParam: 0,
    getNextPageParam: nextPageOffset,
    enabled: engineReady,
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
    retry: 1,
    retryDelay: 350,
  });
  const extras = useAlbumExtras(uri, engineReady);
  const details = useMemo(
    () => withPlayCounts(combineAlbumPages(query.data?.pages), extras?.playCounts),
    [extras, query.data],
  );
  // tiles hand over the whole release, other places only name and cover
  const known = summary as Partial<ArtistRelease> | undefined;
  const name = details?.name ?? known?.name ?? t("entity.album");
  const image = details?.coverUri ?? known?.coverUri;
  const artists = details?.artists ?? known?.artists ?? [];
  const type = details?.releaseType ?? known?.releaseType;
  const date = releaseDateText({ ...known, ...details });
  const tracks = details?.tracks ?? [];
  const tint = useCoverTint(image);

  const count = details && (details.total ?? tracks.length);
  const length = query.hasNextPage ? 0 : tracks.reduce((sum, track) => sum + (track.durationMs ?? 0), 0);
  const facts = [
    [t("album.released"), date],
    [t("album.length"), count ? [formatTrackCount(count), length > 0 && formatListeningTime(length)].filter(Boolean).join(", ") : ""],
    [t("album.label"), details?.label],
  ].filter(([, value]) => value);

  return (
    <div className="album-page" style={tint}>
      <EntityHeroWash tint={tint} strong />
      <div className="album-side">
        <div className="album-side-inner">
          <div ref={cover} className="album-cover">
            <AlbumArt title={name} size="feature" image={image} priority />
          </div>
          {details && tracks.length > 0 && (
            <div className="hero-actions">
              <button type="button" className="primary-button hero-play" aria-label={t("entity.playName", { name })}
                onClick={() => playLibraryContext(uri, tracks, { playUri }, librespotReady ? "librespot" : "desktop")}>
                <Play fill="currentColor" size={18} aria-hidden="true" />{t("home.play")}
              </button>
              {librespotReady && <ShuffleButton uri={uri} name={name} tracks={tracks} />}
              <AddToRoomButton uri={uri} name={name} tracks={tracks} complete={!query.hasNextPage} />
            </div>
          )}
          {facts.length > 0 && (
            <dl className="album-facts">
              {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
        </div>
      </div>

      <div className="album-main">
        <header className="entity-hero-copy album-heading">
          <FitTitle name={name} longFrom={22} />
          <p>
            {artists.length > 0 && <ArtistLinks creators={artists} />}
            <span>{type ? releaseTypeLabel(type) : t("entity.album")}</span>
          </p>
        </header>

        {details ? (
          <>
            <TrackList
              tracks={tracks}
              dense
              showCover={false}
              showAlbum={false}
              onPlay={(trackUri) => playContext(uri, trackUri, librespotReady ? tracks : undefined)}
              onQueue={(trackUri) => void desktopApi.addToQueue(trackUri, tracks.find((track) => track.uri === trackUri))}
              empty={t("entity.albumEmpty")}
            />
            {query.hasNextPage && (
              <LoadMore pending={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()} />
            )}
          </>
        ) : query.isError ? (
          <StateView kind="error" title={t("libraryUi.detailsUnavailable")} detail={t("libraryUi.reopenHint")} onRetry={() => void query.refetch()} />
        ) : (
          <div className="album-skeleton" role="status" aria-label={t("libraryUi.detailsLoading")}>
            {Array.from({ length: 8 }, (_, index) => <span key={index} />)}
          </div>
        )}
      </div>

      {extras && (
        <ReleaseRows
          title={artists[0] ? t("album.moreBy", { name: artists[0].name }) : t("album.more")}
          releases={extras.moreReleases}
          rows={1}
          count={false}
        />
      )}
    </div>
  );
}
