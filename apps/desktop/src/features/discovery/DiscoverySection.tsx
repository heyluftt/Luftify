import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Shuffle } from "lucide-react";
import { memo, useCallback, useState } from "react";
import { StateView } from "../../components/ui/StateView";
import { DiscoveryTrack } from "./DiscoveryTrack";
import { t } from "../../i18n";
import { useStarting } from "../../layouts/useStarting";
import { NEW_RELEASES_KEY } from "../home/useHomeNewReleases";
import { playbackCommands } from "../playback/playbackCommands";
import { usePlayerStore } from "../../stores/playerStore";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { useTasteHides } from "../taste/tasteHides";
import { useAutoMixes, type AutoMix } from "./autoMixes";
import { MixShelf } from "./MixShelf";
import { MixUndoNotice } from "./MixUndoNotice";
import { useMixLibrary, type SavedMix } from "./mixLibrary";
import { autoMixTitle, keptName, mixContextUri, mixTitle } from "./mixPresentation";
import { refreshMixes } from "./refreshMixes";
import "../../styles/components/discovery.css";

const DISCOVERY_CONTEXT_PREFIX = "spotify:search:luftify-discovery-";

export const DiscoverySection = memo(function DiscoverySection({ analyticsEnabled }: { analyticsEnabled: boolean }) {
  const { localReady } = usePlaybackEngine();
  const currentUri = usePlayerStore((store) => store.playback?.currentItem?.uri);
  const isSaved = usePlayerStore((store) => store.playback?.isSaved);
  const playingContext = usePlayerStore((store) => store.playback?.contextUri);
  const isPlaying = usePlayerStore((store) => !!store.playback?.isPlaying);
  const { playContext, playUri } = playbackCommands;
  const client = useQueryClient();
  const { mixes, mixing, failed, save } = useAutoMixes();
  const { mixes: kept, storageError, keep, remove, restore } = useMixLibrary();
  const { directions: hidden, hideDirection, showDirections } = useTasteHides();
  const [selected, setSelected] = useState<string>();
  const [removed, setRemoved] = useState<SavedMix>();
  const dismissRemoved = useCallback(() => setRemoved(undefined), []);
  const openedAuto = mixes.find((mix) => mix.id === selected);
  const opened = openedAuto ?? kept.find((mix) => mix.id === selected);
  const openedTitle = openedAuto ? autoMixTitle(openedAuto) : opened && mixTitle(opened);
  const tracks = opened?.picks.map((pick) => pick.track) ?? [];
  const ready = localReady && analyticsEnabled;
  const mixId = playingContext?.startsWith(DISCOVERY_CONTEXT_PREFIX)
    ? playingContext.slice(DISCOVERY_CONTEXT_PREFIX.length)
    : undefined;

  const refresh = (options: Partial<Parameters<typeof refreshMixes>[0]> = {}) => {
    void refreshMixes({ signal: new AbortController().signal, ...options })
      .then((changed) => { if (changed) void client.invalidateQueries({ queryKey: NEW_RELEASES_KEY }); })
      .catch(() => useAutoMixes.setState({ failed: true }));
  };
  const none = ready && mixes.length === 0 && kept.length === 0;
  const starting = useStarting();
  const firstRun = useQuery({
    queryKey: ["first-mixes"],
    queryFn: async () => {
      const changed = await refreshMixes({ signal: new AbortController().signal });
      if (changed) void client.invalidateQueries({ queryKey: NEW_RELEASES_KEY });
      return changed;
    },
    enabled: none && !starting,
    staleTime: 5 * 60_000,
    // the prefetch may give up its run while we wait on it
    retry: (count, error) => count < 2 && error.name === "AbortError",
  });
  const brokenOff = none && firstRun.isError && mixing === undefined;
  const waiting = none && !failed && firstRun.isPending;
  const withoutMix = (mix: AutoMix) => save({ mixes: useAutoMixes.getState().mixes.filter(({ id }) => id !== mix.id) });

  return <section className="section-block discovery-section" aria-label={t("discovery.collection")}>
    <div className="section-title"><h2>{t("discovery.collection")}</h2>
      <div className="discovery-actions">
        {hidden.length > 0 && <button className="text-button" type="button" disabled={!ready || mixing !== undefined}
          onClick={() => { showDirections(); refresh({ missing: true }); }}>{t("discovery.showDirections")}</button>}
        <button className="secondary-button discovery-generate" type="button" disabled={!ready || mixing !== undefined}
          onClick={() => refresh({ force: true })}>
          <Shuffle size={15} aria-hidden="true" />
          {t(mixing !== undefined ? "discovery.remixing" : "discovery.remix")}
        </button>
      </div>
    </div>
    {(!analyticsEnabled || !localReady) && <p className="discovery-note">{t(!analyticsEnabled ? "discovery.analytics" : "discovery.libre")}</p>}
    <div role="status" aria-live="polite">
      {storageError && <StateView compact kind="error" title={t("discovery.storageError")} />}
      {(failed || brokenOff) && <StateView compact kind="error" title={t("discovery.error")} onRetry={() => { if (brokenOff) void firstRun.refetch(); else refresh({ missing: true }); }} />}
    </div>
    {none && firstRun.isSuccess && mixing === undefined && !failed && <p className="discovery-note">{t("discovery.noProfile")}</p>}
    <MixShelf mixes={mixes} kept={kept} mixing={mixing ?? (waiting ? "" : undefined)} selected={selected} canPlay={localReady}
      onSelect={(id) => setSelected(selected === id ? undefined : id)}
      playback={{
        ...(mixId ? { mixId } : {}),
        playing: isPlaying,
        play: (mix) => playUri(mixContextUri(mix), mix.picks.map(({ track }) => track)),
        pause: () => playbackCommands.send({ command: "pause" }),
      }}
      onKeep={(mix) => {
        if (!keep({ ...mix, name: keptName(mix) })) return;
        withoutMix(mix);
        refresh({ missing: true });
      }}
      onRemix={(mix) => refresh({ only: mix.id })}
      onHide={(mix) => {
        hideDirection({ title: autoMixTitle(mix), artists: mix.artists });
        withoutMix(mix);
      }}
      onRemove={(mix) => {
        if (!remove(mix.id)) return;
        if (selected === mix.id) setSelected(undefined);
        setRemoved(mix);
      }} />
    {removed && <MixUndoNotice title={mixTitle(removed)} onDismiss={dismissRemoved}
      onUndo={() => { restore(removed); setRemoved(undefined); }} />}
    {opened && <>
      <div className="mix-detail-heading">
        <strong className="mix-detail-title">{openedTitle}</strong>
        <span>{t("discovery.count", { count: tracks.length })}</span>
        <button type="button" className="ghost-button" onClick={() => setSelected(undefined)}>{t("discovery.closeMix")}</button>
      </div>
      <ol className="discovery-tracks">{opened.picks.map((pick) =>
        <DiscoveryTrack key={pick.track.uri} {...pick} disabled={!localReady}
          current={currentUri === pick.track.uri}
          saved={currentUri === pick.track.uri && !!isSaved}
          onPlay={() => playContext(mixContextUri(opened), pick.track.uri, tracks)} />)}</ol>
    </>}
  </section>;
});
