import type { MediaItem } from "@luft/protocol-types";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { prefetchCover } from "../../components/coverQuery";
import { t } from "../../i18n";
import { playAnalyticsTrack } from "../analytics/analyticsPlayback";
import type { AnalyticsCreator, AnalyticsTrack } from "../analytics/analyticsTypes";
import { analyticsArtistDisplayKey, useAnalyticsArtistDisplays } from "../analytics/useAnalyticsArtistDisplays";
import { usePlaylistLibrary } from "../library/libraryQueries";
import { prefersLessMotion } from "../motion/motionLevel";
import { usePlaybackActions } from "../playback/usePlayback";
import { DEFAULT_LOOK } from "./recapLook";
import { recapFacts, recapSlides, slideCover, type RecapSlideId } from "./recapPlan";
import { preparePoster } from "./recapPosterDraw";
import { markRecapSeen } from "./recapSeen";
import { IntroSlide, TimeSlide, TopArtistSlide, TopTrackSlide, TopTracksSlide, type RecapSlideProps } from "./RecapSlides";
import { DiscoveriesSlide, OnRepeatSlide, PlacesSlide, RhythmSlide } from "./RecapSlidesMore";
import { recapSoundPreferred, rememberRecapSound, soundtrackPlan } from "./recapSoundtrack";
import { useRecapStore } from "./recapStore";
import { SummarySlide, type SummaryExtras } from "./RecapSummary";
import type { RecapPeriod } from "./recapTypes";
import { RecapWashes } from "./RecapWashes";
import { paletteStyle, useRecapLooks } from "./useRecapLook";
import { useCoverData, useRecap, useRecapCatalog, useRecapPreviews } from "./useRecaps";
import { useRecapSoundtrack } from "./useRecapSoundtrack";
import { useStoryPages } from "./useStoryPages";
import { useStoryPresence } from "./useStoryPresence";

// schweres erst danach
const OPENING_MS = 800;

/** How long each page stays before the story moves on. The summary waits. */
const SLIDE_MS: Record<RecapSlideId, number> = {
  intro: 5_500,
  time: 7_000,
  topTrack: 7_500,
  topTracks: 8_500,
  topArtist: 7_500,
  discoveries: 7_000,
  onRepeat: 7_500,
  rhythm: 7_500,
  places: 7_500,
  summary: 0,
};

function toMediaItem(track: AnalyticsTrack): MediaItem {
  return {
    uri: track.uri,
    source: "spotify",
    itemType: "track",
    title: track.title,
    creators: track.creators.map((creator) => ({ name: creator.name, ...(creator.uri ? { uri: creator.uri } : {}) })),
    ...(track.albumName ? { albumName: track.albumName } : {}),
    ...(track.albumUri ? { albumUri: track.albumUri } : {}),
    ...(track.durationMs ? { durationMs: track.durationMs } : {}),
    ...(track.coverUri ? { coverUri: track.coverUri } : {}),
    explicit: false,
    playable: true,
  };
}

export function RecapStory({ period, onClose }: { period: RecapPeriod; onClose: () => void }) {
  const client = useQueryClient();
  const recap = useRecap(period);
  const data = recap.data;
  const facts = useMemo(() => (data ? recapFacts(data, period) : undefined), [period, data]);
  // the title page is there at once, the rest follows with the numbers
  const slides = useMemo<RecapSlideId[]>(() => (data && facts ? recapSlides(data, period, facts) : ["intro"]), [facts, period, data]);
  const story = useStoryPages(slides.length);
  const { index, paused, go } = story;
  const dialog = useRef<HTMLDivElement>(null);
  const { closing, close } = useStoryPresence(dialog, onClose);

  const [sound, setSound] = useState(recapSoundPreferred);
  const plan = useMemo(() => (data ? soundtrackPlan(slides, data) : []), [data, slides]);
  const soundtrack = useRecapSoundtrack({ plan, index, enabled: sound && !closing });
  const toggleSound = () => setSound((value) => { rememberRecapSound(!value); return !value; });

  const artists = useMemo(() => {
    const list = data?.overview.topArtists.slice(0, 5) ?? [];
    return data?.topNewArtist ? [...list, data.topNewArtist] : list;
  }, [data]);
  const displays = useAnalyticsArtistDisplays(artists, Boolean(data));
  const artistImage = (creator: AnalyticsCreator) => displays.get(analyticsArtistDisplayKey(creator))?.imageUri
    ?? data?.overview.topTracks.find(({ track }) => track.creators.some((other) => other.name === creator.name))?.track.coverUri;
  const library = usePlaylistLibrary(Boolean(data));
  const playlists = useMemo(() => new Map((library.view.data?.items ?? []).map((item) => [item.uri, item])), [library.view.data?.items]);
  const { playContext, playUri } = usePlaybackActions();
  const catalog = useRecapCatalog();
  // Another new recap waiting: the summary offers it, so several in a row play on.
  const nextNew = catalog.fresh.find((other) => other.id !== period.id);
  const openRecap = useRecapStore((store) => store.open);

  const preview = useRecapPreviews(catalog.periods).previews.get(period.id);
  const topCover = data?.overview.topTracks[0]?.track.coverUri ?? preview?.coverUris[0];
  const introCovers = preview?.coverUris.length ? preview.coverUris
    : [...new Set(data?.overview.topTracks.flatMap(({ track }) => track.coverUri ?? []))];
  const covers = slides.map((slide) => (data && slideCover(slide, data, artistImage)) || topCover);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setOpened(true), OPENING_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const looks = useRecapLooks(opened ? [topCover, ...covers] : [topCover]);
  const topData = useCoverData(topCover);
  const slide = slides[index]!;

  useEffect(() => markRecapSeen(period.id), [period.id]);
  useEffect(() => {
    if (!data) return;
    for (const { track } of data.overview.topTracks.slice(0, 1)) if (track.coverUri) void prefetchCover(client, track.coverUri, "feature");
    if (data.onRepeat?.track.coverUri) void prefetchCover(client, data.onRepeat.track.coverUri, "feature");
  }, [client, data]);

  const topLook = looks.get(topCover ?? "") ?? DEFAULT_LOOK;
  useEffect(() => {
    if (!data || !facts || index !== story.last - 2) return;
    const timer = window.setTimeout(() => void preparePoster({ recap: data, period, facts, look: topLook, coverData: topData }), OPENING_MS);
    return () => window.clearTimeout(timer);
  }, [index, story.last, data, facts, period, topLook, topData]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close(); }
      else if (event.key === "ArrowRight") { event.preventDefault(); go(index + 1); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); go(index - 1); }
      else if (event.key === " " && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); story.setPaused((value) => !value); }
      else if (event.key.toLowerCase() === "m" && soundtrack.offered) { event.preventDefault(); toggleSound(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  });

  const props: RecapSlideProps | undefined = data && facts ? {
    recap: data,
    period,
    facts,
    artistImage,
    playlistInfo: (uri) => {
      const item = playlists.get(uri);
      return item ? { name: item.name, ...(item.coverUri ? { coverUri: item.coverUri } : {}) } : undefined;
    },
    onPlayTrack: (track) => {
      soundtrack.release();
      void playAnalyticsTrack(track, { playContext, playUri });
    },
  } : undefined;
  const summary: SummaryExtras = {
    look: topLook,
    coverData: topData,
    onReplay: story.replay,
    ...(nextNew ? { next: { title: nextNew.title, open: () => openRecap(nextNew) } } : {}),
    onPlayTop: () => {
      const items = (data?.overview.topTracks ?? []).map((entry) => toMediaItem(entry.track));
      if (!items[0]) return;
      soundtrack.release();
      playUri(items[0].uri, items);
    },
  };
  const view = (id: RecapSlideId): ReactNode => {
    if (id === "intro") return <IntroSlide period={period} covers={introCovers} />;
    return props ? renderSlide(id, props, summary) : null;
  };
  const autoAdvance = Boolean(data && SLIDE_MS[slide] > 0 && !prefersLessMotion());

  return createPortal(
    <div className="recap-backdrop" style={paletteStyle(topLook.palette)} role="presentation" data-closing={closing || undefined}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <RecapWashes looks={looks} active={covers[index]} />
      <div ref={dialog} className="recap-story" role="dialog" aria-modal="true"
        aria-label={t("recap.story.label", { title: period.title })} tabIndex={-1} data-slide={slide} data-paused={paused}>
        <RecapWashes looks={looks} active={covers[index]} />
        <div className="recap-stage" data-back={story.direction < 0 || undefined} {...story.pointer}>
          {recap.isError
            ? <div className="recap-slide recap-state"><p>{t("recap.story.error")}</p>
              <button type="button" className="recap-action" onClick={() => void recap.refetch()}>{t("recap.story.retry")}</button></div>
            : story.pages.map((page) => <div key={page.key} className="recap-page" data-leaving={page.leaving || undefined} aria-hidden={page.leaving || undefined}>
              {view(slides[page.index] ?? "intro")}
            </div>)}
        </div>
        {data && <div className="recap-progress" aria-hidden="true">
          {slides.map((id, position) => (
            <span key={`${story.run}-${id}`} className={position < index ? "is-done" : undefined}>
              {position === index && (autoAdvance
                ? <i style={{ animationDuration: `${SLIDE_MS[id]}ms` }} onAnimationEnd={() => go(index + 1)} />
                : <i className="is-still" />)}
            </span>
          ))}
        </div>}
        <div className="recap-controls">
          {soundtrack.offered && (
            <button type="button" aria-pressed={sound} aria-label={t(sound ? "recap.story.soundOff" : "recap.story.soundOn")} title={t(sound ? "recap.story.soundOff" : "recap.story.soundOn")} onClick={toggleSound}>
              {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
          )}
          {autoAdvance && (
            <button type="button" aria-label={t(paused ? "recap.story.resume" : "recap.story.pause")} title={t(paused ? "recap.story.resume" : "recap.story.pause")} onClick={() => story.setPaused((value) => !value)}>
              {paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
            </button>
          )}
          <button type="button" aria-label={t("recap.story.close")} title={t("recap.story.close")} onClick={close}><X size={18} /></button>
        </div>
        {index === 0 && !recap.isError && <p className="recap-hint" role="status">{t(data ? "recap.story.hint" : "recap.story.loading")}</p>}
      </div>
      <button type="button" className="recap-nav is-previous" disabled={index === 0} aria-label={t("recap.story.previous")} onClick={() => go(index - 1)}><ChevronLeft size={22} /></button>
      <button type="button" className="recap-nav is-next" disabled={index >= story.last} aria-label={t("recap.story.next")} onClick={() => go(index + 1)}><ChevronRight size={22} /></button>
    </div>,
    document.body,
  );
}

function renderSlide(slide: Exclude<RecapSlideId, "intro">, props: RecapSlideProps, summary: SummaryExtras): ReactNode {
  switch (slide) {
    case "time": return <TimeSlide {...props} />;
    case "topTrack": return <TopTrackSlide {...props} />;
    case "topTracks": return <TopTracksSlide {...props} />;
    case "topArtist": return <TopArtistSlide {...props} />;
    case "discoveries": return <DiscoveriesSlide {...props} />;
    case "onRepeat": return <OnRepeatSlide {...props} />;
    case "rhythm": return <RhythmSlide {...props} />;
    case "places": return <PlacesSlide {...props} />;
    case "summary": return <SummarySlide {...props} {...summary} />;
  }
}
