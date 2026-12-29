import type { EntitySummary } from "@luft/protocol-types";
import { useState } from "react";
import { TrackList } from "../../components/TrackList";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import { compactNumber } from "../compactNumber";
import { useArtistOverview } from "../entities/catalogExtras";
import { playLibraryContext, playLibraryTrack } from "../entities/entityPlayback";
import { usePlaybackActions } from "../playback/usePlayback";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { SearchTopCard } from "./SearchTopResult";

export function SearchTopArtist({ artist, onOpen }: { artist: EntitySummary; onOpen: () => void }) {
  const { engineReady, localReady } = usePlaybackEngine();
  const playback = usePlaybackActions();
  const { data: overview, isPending } = useArtistOverview(artist.uri, engineReady);
  const [broken, setBroken] = useState(false);
  const mode = localReady ? "librespot" : "desktop";
  const { name, uri, coverUri } = artist;
  const tracks = overview?.popularTracks ?? [];
  const wide = broken ? undefined : overview?.headerUri;
  const picture = wide ?? (isPending ? undefined : coverUri);
  const listeners = overview?.monthlyListeners;

  return (
    <SearchTopCard
      name={name}
      detail={listeners ? `${t("search.kind.artist")} · ${compactNumber(listeners)} ${t("artist.listeners")}` : t("search.kind.artist")}
      image={coverUri}
      picture={picture ? { image: picture, portrait: !wide, onError: () => setBroken(true) } : undefined}
      hideCover
      openLabel={t("search.open", { name })}
      playLabel={t("search.play", { name })}
      onOpen={onOpen}
      onPlay={tracks.length > 0 ? () => playLibraryContext(uri, tracks, playback, mode) : undefined}
    >
      {tracks.length > 0 && (
        <TrackList
          tracks={tracks.slice(0, 4)}
          dense
          showAlbum={false}
          onPlay={(trackUri) => playLibraryTrack({ uri: trackUri }, playback, { uri, tracks }, mode)}
          onQueue={(trackUri) => void desktopApi.addToQueue(trackUri, tracks.find((track) => track.uri === trackUri))}
        />
      )}
    </SearchTopCard>
  );
}
