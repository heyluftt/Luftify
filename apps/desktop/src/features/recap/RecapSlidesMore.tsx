import { Play } from "lucide-react";
import type { ReactNode } from "react";
import { AlbumArt } from "../../components/AlbumArt";
import { t } from "../../i18n";
import { formatHour, formatListeningTime, joinCreatorNames } from "../analytics/analyticsFormatting";
import { formatRecapDay, recapCount, recapPersona, recapTaste } from "./recapFormat";
import { RecapClock } from "./RecapClock";
import { BigNumber, PlayButton, SlideArt, SlideFrame, SlideRows, delay, type RecapSlideProps } from "./RecapSlides";

function Pick({ image, title, label, detail, at, round, onPlay }: {
  image: string | undefined; title: string; label: string; detail?: string | undefined; at: number; round?: boolean; onPlay?: () => void;
}) {
  const content: ReactNode = <>
    <AlbumArt title={title} image={image} size="medium" priority />
    <span><small>{label}</small><strong>{title}</strong>{detail && <small>{detail}</small>}</span>
    {onPlay && <Play size={16} fill="currentColor" aria-hidden="true" />}
  </>;
  const shared = { className: "recap-pick recap-enter", style: delay(at), "data-round": round || undefined };
  return onPlay
    ? <button type="button" {...shared} onClick={(event) => { event.stopPropagation(); onPlay(); }}>{content}</button>
    : <div {...shared}>{content}</div>;
}

export function DiscoveriesSlide({ recap, artistImage, onPlayTrack }: RecapSlideProps) {
  const top = recap.topNewArtist;
  const discovery = recap.topDiscovery;
  return (
    <SlideFrame eyebrow={t("recap.discoveries.lead")} className="recap-discoveries">
      <BigNumber value={recap.newArtistCount} unit={t(recap.newArtistCount === 1 ? "recap.discoveries.unitOne" : "recap.discoveries.unit")} />
      {recap.newTrackCount > 0 && <p className="recap-subline recap-enter" style={delay(260)}>
        {recap.newTrackCount === 1 ? t("recap.discoveries.tracksOne") : t("recap.discoveries.tracks", { n: recapCount(recap.newTrackCount) })}
      </p>}
      <div className="recap-picks">
        {top && <Pick at={420} round image={artistImage(top.creator)} label={t("recap.discoveries.top")} title={top.creator.name} />}
        {discovery && <Pick at={520} image={discovery.track.coverUri} label={t("recap.discoveries.song")} title={discovery.track.title}
          detail={joinCreatorNames(discovery.track.creators)} onPlay={() => onPlayTrack(discovery.track)} />}
      </div>
    </SlideFrame>
  );
}

export function OnRepeatSlide({ recap, onPlayTrack }: RecapSlideProps) {
  const repeat = recap.onRepeat;
  if (!repeat) return null;
  return (
    <SlideFrame eyebrow={t("recap.onRepeat.lead")} className="recap-on-repeat" art={<div className="recap-echo" aria-hidden="true">
      {[3, 2, 1, 0].map((layer) => <span key={layer} data-layer={layer}><AlbumArt title={repeat.track.title} image={repeat.track.coverUri} size="feature" priority /></span>)}
    </div>}>
      <p className="recap-times recap-enter" style={delay(140)}>{t("recap.topTracks.plays", { n: recapCount(repeat.playCount) })}</p>
      <h2 className="recap-headline recap-enter" style={delay(220)}>{repeat.track.title}</h2>
      <p className="recap-subline recap-enter" style={delay(300)}>{joinCreatorNames(repeat.track.creators)}</p>
      <SlideRows from={400} rows={[t("recap.onRepeat.day", { day: formatRecapDay(repeat.dayStartMs) })]} />
      <PlayButton track={repeat.track} onPlay={onPlayTrack} at={520} />
    </SlideFrame>
  );
}

export function RhythmSlide({ recap, facts }: RecapSlideProps) {
  return (
    <SlideFrame eyebrow={t("recap.rhythm.lead")} className="recap-rhythm"
      art={<RecapClock recap={recap} peakHour={facts.peakHour} label={facts.peakHour === undefined ? undefined : formatHour(facts.peakHour)} />}>
      <h2 className="recap-headline recap-enter" style={delay(150)}>{recapPersona(facts)}</h2>
      <p className="recap-subline recap-enter" style={delay(230)}>{recapTaste(facts)}</p>
      <SlideRows from={340} rows={[
        facts.longestStreak >= 2 && t("recap.rhythm.streak", { n: facts.longestStreak }),
        facts.busiestDay && `${t("recap.rhythm.busiest", { day: formatRecapDay(facts.busiestDay.dayStartMs) })}, ${formatListeningTime(facts.busiestDay.listeningMs)}`,
      ]} />
    </SlideFrame>
  );
}

export function PlacesSlide({ recap, playlistInfo }: RecapSlideProps) {
  const playlist = recap.overview.topPlaylists[0];
  const info = playlist ? playlistInfo(playlist.playlistUri) : undefined;
  const album = recap.topAlbum;
  return (
    <SlideFrame eyebrow={t("recap.places.lead")} className="recap-places">
      {playlist && <div className="recap-place recap-enter" style={delay(120)}>
        <AlbumArt title={info?.name ?? playlist.playlistName ?? ""} image={info?.coverUri} size="large" priority />
        <small>{t("recap.places.playlist")}</small>
        <strong>{info?.name ?? playlist.playlistName ?? "—"}</strong>
        <span>{formatListeningTime(playlist.listeningMs)}</span>
      </div>}
      {album && <div className="recap-place recap-enter" style={delay(260)}>
        <AlbumArt title={album.albumName} image={album.coverUri ?? undefined} size="large" priority />
        <small>{t("recap.places.album")}</small>
        <strong>{album.albumName}</strong>
        <span>{[album.artistName, formatListeningTime(album.listeningMs)].filter(Boolean).join(" · ")}</span>
      </div>}
    </SlideFrame>
  );
}
