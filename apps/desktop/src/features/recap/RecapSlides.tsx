import { Play } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { AlbumArt } from "../../components/AlbumArt";
import { t } from "../../i18n";
import { formatListeningTime, joinCreatorNames } from "../analytics/analyticsFormatting";
import type { AnalyticsCreator, AnalyticsTrack } from "../analytics/analyticsTypes";
import { formatRecapDate, recapAmount, recapChangeText, recapCount, recapPercent } from "./recapFormat";
import type { RecapFacts } from "./recapPlan";
import type { ListeningRecap, RecapPeriod } from "./recapTypes";
import { RecapActivityChart } from "./RecapCharts";
import { useCountUp } from "./useCountUp";

export interface RecapSlideProps {
  recap: ListeningRecap;
  period: RecapPeriod;
  facts: RecapFacts;
  artistImage: (creator: AnalyticsCreator) => string | undefined;
  playlistInfo: (uri: string) => { name?: string; coverUri?: string } | undefined;
  onPlayTrack: (track: AnalyticsTrack) => void;
}

export function delay(ms: number) {
  return { "--recap-delay": `${ms}ms` } as CSSProperties;
}

export function SlideFrame({ eyebrow, art, children, className }: { eyebrow: string; art?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={["recap-slide", className].filter(Boolean).join(" ")}>
      {art}
      <p className="recap-eyebrow recap-enter" style={delay(60)}>{eyebrow}</p>
      {children}
    </div>
  );
}

export function SlideArt({ title, image }: { title: string; image: string | undefined }) {
  return <div className="recap-art" aria-hidden="true"><AlbumArt title={title} image={image} size="feature" priority /></div>;
}

/** Plain lines, one after another. */
export function SlideRows({ rows, from }: { rows: (string | false | undefined)[]; from: number }) {
  return <ul className="recap-rows">
    {rows.filter((row): row is string => !!row).map((row, index) => <li key={row} className="recap-enter" style={delay(from + index * 90)}>{row}</li>)}
  </ul>;
}

export function PlayButton({ track, onPlay, at }: { track: AnalyticsTrack; onPlay: (track: AnalyticsTrack) => void; at: number }) {
  return <button type="button" className="recap-action recap-enter" style={delay(at)} onClick={(event) => { event.stopPropagation(); onPlay(track); }}>
    <Play size={15} fill="currentColor" aria-hidden="true" />{t("recap.play")}
  </button>;
}

export function IntroSlide({ period, covers }: { period: RecapPeriod; covers: string[] }) {
  const shown = covers.length >= 4 ? covers.slice(0, 4) : covers.slice(0, 1);
  return (
    <div className="recap-slide recap-intro">
      <div className="recap-art recap-intro-covers" data-count={shown.length} aria-hidden="true">
        {shown.map((cover, index) => <span key={cover} style={delay(index * 90)}><AlbumArt title={period.title} image={cover} size="large" priority /></span>)}
      </div>
      <p className="recap-eyebrow recap-enter" style={delay(260)}>{period.eyebrow}</p>
      <h2 className="recap-intro-title recap-enter" style={delay(340)}>{period.title}</h2>
      <p className="recap-subline recap-enter" style={delay(440)}>{period.dates}</p>
      {period.provisional && <p className="recap-note recap-enter" style={delay(520)}>{t("recap.provisional")}</p>}
    </div>
  );
}

export function BigNumber({ value, unit }: { value: number; unit: string }) {
  const counted = useCountUp(value, true);
  return <p className="recap-big-number recap-enter" style={delay(120)}><strong>{recapCount(counted)}</strong><span>{unit}</span></p>;
}

export function TimeSlide({ recap, period, facts }: RecapSlideProps) {
  const amount = recapAmount(recap.overview.totalListeningMs);
  return (
    <SlideFrame eyebrow={t("recap.time.lead")} className="recap-time">
      <BigNumber value={amount.value} unit={amount.unit} />
      <SlideRows from={420} rows={[
        recapChangeText(facts.change),
        t("recap.time.days", { active: facts.activeDays, total: facts.periodDays }),
        t("recap.time.plays", { n: recapCount(recap.overview.qualifiedPlayCount) }),
      ]} />
      <RecapActivityChart recap={recap} period={period} delayMs={650} />
    </SlideFrame>
  );
}

export function TopTrackSlide({ recap, period, onPlayTrack }: RecapSlideProps) {
  const top = recap.overview.topTracks[0]!;
  const firstHeard = recap.topTrackFirstHeardMs;
  return (
    <SlideFrame eyebrow={t("recap.topTrack.lead")} art={<SlideArt title={top.track.title} image={top.track.coverUri} />}>
      <h2 className="recap-headline recap-enter" style={delay(150)}>{top.track.title}</h2>
      <p className="recap-subline recap-enter" style={delay(230)}>{joinCreatorNames(top.track.creators)}</p>
      <SlideRows from={340} rows={[
        `${top.playCount === 1 ? t("recap.topTrack.playsOne") : t("recap.topTrack.plays", { n: recapCount(top.playCount) })}, ${t("recap.topTrack.total", { time: formatListeningTime(top.listeningMs) })}`,
        firstHeard != null && t(firstHeard < period.fromMs ? "recap.topTrack.since" : "recap.topTrack.found", { date: formatRecapDate(firstHeard) }),
      ]} />
      <PlayButton track={top.track} onPlay={onPlayTrack} at={560} />
    </SlideFrame>
  );
}

export function TopTracksSlide({ recap, onPlayTrack }: RecapSlideProps) {
  return (
    <SlideFrame eyebrow={t("recap.topTracks.lead")} className="recap-ranking">
      <ol className="recap-list">
        {recap.overview.topTracks.slice(0, 5).map((entry, index) => (
          <li key={entry.track.uri} className="recap-enter" style={delay(120 + index * 80)}>
            <button type="button" onClick={(event) => { event.stopPropagation(); onPlayTrack(entry.track); }}>
              <span className="recap-rank">{index + 1}</span>
              <AlbumArt title={entry.track.title} image={entry.track.coverUri} size="medium" priority />
              <span className="recap-list-copy">
                <strong>{entry.track.title}</strong>
                <small>{joinCreatorNames(entry.track.creators)}</small>
              </span>
              <span className="recap-list-meta">{t("recap.topTracks.plays", { n: recapCount(entry.playCount) })}</span>
            </button>
          </li>
        ))}
      </ol>
    </SlideFrame>
  );
}

export function TopArtistSlide({ recap, facts, artistImage }: RecapSlideProps) {
  const [top, ...rest] = recap.overview.topArtists.slice(0, 4);
  if (!top) return null;
  return (
    <SlideFrame eyebrow={t("recap.topArtist.lead")} art={<SlideArt title={top.creator.name} image={artistImage(top.creator)} />}>
      <h2 className="recap-headline recap-enter" style={delay(150)}>{top.creator.name}</h2>
      <p className="recap-subline recap-enter" style={delay(230)}>
        {[t("recap.topArtist.time", { time: formatListeningTime(top.listeningMs) }),
          facts.topArtistShare !== undefined && t("recap.topArtist.share", { pct: recapPercent(facts.topArtistShare) })].filter(Boolean).join(", ")}
      </p>
      {rest.length > 0 && <ol className="recap-rows recap-runners" aria-label={t("recap.topArtists.more")}>
        {rest.map((artist, index) => <li key={artist.creator.uri ?? artist.creator.name} className="recap-enter" style={delay(340 + index * 90)}>
          <b>{index + 2}</b>{artist.creator.name}<span>{formatListeningTime(artist.listeningMs)}</span>
        </li>)}
      </ol>}
    </SlideFrame>
  );
}
