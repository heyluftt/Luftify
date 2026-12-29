import type { EntitySummary } from "@luft/protocol-types";
import { Play } from "lucide-react";
import { useEffect, useRef } from "react";
import { AlbumArt } from "../../../components/AlbumArt";
import { t } from "../../../i18n";
import { formatTrackCount, LIKED_COLLECTION_URI } from "../../library/libraryPresentation";
import { useLikedLibrary, useLikedTrackUris, usePlaylistLibrary } from "../../library/libraryQueries";
import { usePlaybackActions } from "../../playback/usePlayback";
import { SkipButton } from "../SkipButton";
import type { StartFlowState } from "../useStartFlow";

const PICKS = 4;

export function StepReady({ warmup, onDone }: { warmup: StartFlowState["warmup"]; onDone: () => void }) {
  const { playUri } = usePlaybackActions();
  const library = usePlaylistLibrary();
  const liked = useLikedTrackUris().data?.length ?? 0;
  const likedTracks = useLikedLibrary().view.data?.items;

  const source = warmup.prepared.length ? warmup.prepared : library.view.data?.items ?? [];
  const picks: EntitySummary[] = source.filter((entry) => entry.library?.trackCount !== 0).slice(0, PICKS);
  if (liked > 0 && picks.length < PICKS) picks.unshift({ uri: LIKED_COLLECTION_URI, name: t("library.liked"), library: { trackCount: liked } });

  const waiting = !warmup.decided || warmup.visible;
  const title = useRef<HTMLHeadingElement>(null);
  // skip button is gone then
  useEffect(() => { if (!waiting && document.activeElement === document.body) title.current?.focus({ preventScroll: true }); }, [waiting]);

  if (waiting) {
    const current = warmup.progress.current;
    return <>
      <h1 id="start-title" tabIndex={-1} ref={title} aria-live="polite">{t("start.ready.soon")}</h1>
      <p>{warmup.offline ? t("start.status.offline") : current ? t("start.ready.current", { name: current }) : t("start.status.library")}</p>
      <div className="start-actions">
        <SkipButton className="start-quiet" onSkip={() => { warmup.skip(); if (!warmup.visible || !picks.length) onDone(); }} />
      </div>
    </>;
  }

  const missing = !picks.length && !library.view.data;
  return <>
    <h1 id="start-title" tabIndex={-1} ref={title} aria-live="polite">{t(picks.length ? "start.ready.title" : missing ? "start.ready.soon" : "start.ready.empty")}</h1>
    {missing && <p>{t("start.status.library")}</p>}
    {picks.length > 0 && <div className="start-picks">
      {picks.map((entry) => <button type="button" key={entry.uri} className="start-pick" onClick={() => { onDone(); playUri(entry.uri, entry.uri === LIKED_COLLECTION_URI ? likedTracks : undefined); }}>
        <AlbumArt title={entry.name} image={entry.coverUri} size="small" priority />
        <span><strong>{entry.name}</strong>{entry.library?.trackCount !== undefined && <small>{formatTrackCount(entry.library.trackCount)}</small>}</span>
        <Play size={18} fill="currentColor" aria-hidden="true" />
      </button>)}
    </div>}
    <div className="start-actions">
      <button type="button" className="start-main" onClick={onDone}>{t(picks.length ? "start.ready.look" : "start.ready.go")}</button>
    </div>
  </>;
}
