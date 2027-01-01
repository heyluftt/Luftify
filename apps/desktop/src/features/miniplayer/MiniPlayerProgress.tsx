import { useMemo, useState } from "react";
import { t } from "../../i18n";
import type { LocalPlaybackInfo } from "../../services/desktopApi";
import { desktopApi } from "../../services/desktopApi";
import { formatTime } from "../playback/formatTime";
import { isPlaybackClockLive, resolvePlaybackDurationMs } from "../playback/playbackClock";
import { SmoothProgressTrack } from "../playback/SmoothProgressTrack";
import { usePlayback } from "../playback/usePlayback";
import { usePlaybackClock } from "../playback/usePlaybackClock";

// Keep clock ticks local so cover, controls and settings do not rerender with time.
export function MiniPlayerProgress({ seekable = true }: { seekable?: boolean }) {
  const { playback, connected, seek } = usePlayback();
  const item = playback?.currentItem;
  const durationMs = resolvePlaybackDurationMs(playback?.durationMs, item?.durationMs);
  const seekActive = seek.status.phase !== "idle";
  const clock = usePlaybackClock({
    positionMs: playback?.positionMs ?? 0,
    durationMs,
    repeatMode: playback?.repeatMode ?? "off",
    playing: Boolean(playback?.isPlaying && item),
    suspended: seekActive || !connected || !isPlaybackClockLive(playback?.clockReady),
    ...(item?.uri ? { trackKey: item.uri } : {}),
    resolutionMs: 1_000,
  });
  return (
    <Timeline
      positionMs={clock.positionMs}
      durationMs={durationMs}
      running={Boolean(playback?.isPlaying && connected && !seekActive && isPlaybackClockLive(playback?.clockReady))}
      trackKey={item?.uri}
      disabled={!connected || !seekable}
      onBegin={seek.begin}
      onPreview={(value) => {
        if (seek.status.phase === "idle") seek.begin();
        seek.preview(value);
      }}
      onCommit={seek.commit}
    />
  );
}

export function MiniLocalProgress({ local }: { local: LocalPlaybackInfo & { receivedAt: number } }) {
  const [target, setTarget] = useState<number | null>(null);
  const reported = useMemo(
    () => local.positionMs + (local.playing ? Math.max(0, Date.now() - local.receivedAt) : 0),
    [local],
  );
  const trackKey = `${local.folder}/${local.title}`;
  const clock = usePlaybackClock({
    positionMs: reported,
    durationMs: local.durationMs,
    repeatMode: "off",
    playing: local.playing,
    suspended: target !== null,
    trackKey,
    resolutionMs: 1_000,
  });
  const commit = () => {
    if (target === null) return;
    void desktopApi.sendLocalAction({ type: "seek", milliseconds: Math.round(target) }).catch(() => undefined);
    setTarget(null);
  };
  return (
    <Timeline
      positionMs={target ?? clock.positionMs}
      durationMs={local.durationMs}
      running={local.playing && target === null}
      trackKey={trackKey}
      disabled={false}
      onPreview={setTarget}
      onCommit={commit}
    />
  );
}

function Timeline({ positionMs, durationMs, running, trackKey, disabled, onBegin, onPreview, onCommit }: {
  positionMs: number;
  durationMs: number;
  running: boolean;
  trackKey: string | undefined;
  disabled: boolean;
  onBegin?: () => void;
  onPreview: (value: number) => void;
  onCommit: () => void;
}) {
  return (
    <div className="mini-timeline">
      <span aria-hidden="true">{formatTime(positionMs)}</span>
      <SmoothProgressTrack className="mini-progress" pixelStep positionMs={positionMs} durationMs={durationMs} running={running} {...(trackKey ? { trackKey } : {})}>
        <input aria-label={t("player.progress")} disabled={disabled || durationMs <= 0} type="range" min={0} max={Math.max(durationMs, 1)} value={positionMs} onPointerDown={() => onBegin?.()} onChange={(event) => onPreview(Number(event.currentTarget.value))} onPointerUp={onCommit} onPointerCancel={onCommit} onKeyUp={onCommit} onBlur={onCommit} />
      </SmoothProgressTrack>
      <span aria-hidden="true">{durationMs > 0 ? formatTime(durationMs) : ""}</span>
    </div>
  );
}
