import { AudioLines, HardDrive, ListMusic, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { t } from "../../i18n";
import { useUiStore } from "../../stores/uiStore";
import { usePresence } from "../../components/ui/usePresence";
import { AudioQuickSettings } from "../audio-control/AudioQuickSettings";
import { useAudioControlSettings } from "../audio-control/audioControl";
import { VolumeSlider } from "../audio-control/VolumeSlider";
import { formatTime } from "../playback/formatTime";
import { SmoothProgressTrack } from "../playback/SmoothProgressTrack";
import { usePlaybackClock } from "../playback/usePlaybackClock";
import { sendLocalTransport, useLocalPlayback, type LocalSnapshot } from "./localMusic";
import { useLocalVolume } from "./localVolume";

export function LocalPlayerBar({
  selection, snapshot, toggle,
}: {
  selection: NonNullable<ReturnType<typeof useLocalPlayback.getState>["selection"]>;
  snapshot: LocalSnapshot | null;
  toggle: () => void;
}) {
  const { id, tracks, index, track } = selection;
  const settings = useAudioControlSettings();
  const volume = useLocalVolume((state) => state.volume);
  const muted = useLocalVolume((state) => state.muted);
  const queueOpen = useUiStore((state) => state.queueOpen);
  const setQueueOpen = useUiStore((state) => state.setQueueOpen);
  const [audioOpen, setAudioOpen] = useState(false);
  const audio = usePresence(audioOpen);
  const [seek, setSeek] = useState<{ value: number; until?: number }>();
  const audioPopover = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => { setAudioOpen(false); }, [pathname, queueOpen]);
  useEffect(() => {
    if (!audioOpen) return;
    const outside = (event: PointerEvent) => {
      if (!audioPopover.current?.contains(event.target as Node)) setAudioOpen(false);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setAudioOpen(false); };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape);
    };
  }, [audioOpen]);

  const durationMs = snapshot?.durationMs ?? 0;
  const playing = snapshot?.phase === "playing";
  const ready = !!snapshot && snapshot.phase !== "loading" && snapshot.phase !== "error";
  const reportedPosition = snapshot?.positionMs ?? 0;
  const pending = seek && (seek.until === undefined
    || (Date.now() < seek.until && Math.abs(reportedPosition - seek.value) > 400));
  const { positionMs } = usePlaybackClock({
    positionMs: pending ? seek.value : reportedPosition,
    durationMs, trackKey: id, repeatMode: "off", playing,
    suspended: Boolean(pending), resolutionMs: 100,
  });
  const commitSeek = () => {
    if (!seek || seek.until !== undefined) return;
    setSeek({ value: seek.value, until: Date.now() + 1_000 });
    void sendLocalTransport(id, { type: "seek", milliseconds: Math.round(seek.value) }).catch(() => undefined);
  };

  return (
    <footer className="playerbar local-player" aria-label={t("player.controls")}>
      <Link to="/local-music" className="track-identity local-player-identity" title={track.name}>
        <span className="local-player-cover"><HardDrive size={23} aria-hidden="true" /></span>
        <span className="track-copy">
          <strong>{track.name}</strong>
          <small>{t("localMusic.title")}</small>
          {snapshot?.phase === "error" && <span role="alert">{t("localMusic.playError")}</span>}
        </span>
      </Link>
      <section className="transport">
        <div className="transport-buttons">
          <button type="button" className="icon-button" title={t("player.previous")} aria-label={t("player.previous")} disabled={index === 0} onClick={() => useLocalPlayback.getState().step(-1)}>
            <SkipBack size={20} fill="currentColor" />
          </button>
          <button type="button" className="play-button" title={t(playing ? "player.pause" : "player.play")} aria-label={t(playing ? "player.pause" : "player.play")} disabled={!ready} onClick={toggle}>
            {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
          </button>
          <button type="button" className="icon-button" title={t("player.next")} aria-label={t("player.next")} disabled={index === tracks.length - 1} onClick={() => useLocalPlayback.getState().step(1)}>
            <SkipForward size={20} fill="currentColor" />
          </button>
        </div>
        <div className="progress-row">
          <time>{formatTime(positionMs)}</time>
          <SmoothProgressTrack positionMs={positionMs} durationMs={durationMs} running={playing && !pending} trackKey={id}>
            <input
              type="range"
              aria-label={t("player.progress")}
              min={0}
              max={Math.max(durationMs, 1)}
              value={Math.min(positionMs, durationMs)}
              disabled={!ready || durationMs === 0}
              onChange={(event) => setSeek({ value: Number(event.currentTarget.value) })}
              onPointerUp={commitSeek}
              onKeyUp={commitSeek}
              onBlur={commitSeek}
              onPointerCancel={() => setSeek(undefined)}
            />
          </SmoothProgressTrack>
          <time>{formatTime(durationMs)}</time>
        </div>
      </section>
      <section className="player-extras">
        <button
          type="button"
          className={queueOpen || pathname === "/queue" ? "icon-button active" : "icon-button"}
          aria-label={t(queueOpen ? "player.closeQueue" : "player.openQueue")}
          title={t(queueOpen ? "player.closeQueue" : "player.openQueue")}
          aria-controls="queue-panel"
          aria-haspopup="dialog"
          aria-expanded={queueOpen}
          onClick={() => setQueueOpen(!queueOpen)}
        >
          <ListMusic size={18} />
        </button>
        <div className="player-audio-control" ref={audioPopover}>
          <button
            type="button"
            className={audioOpen || pathname === "/modules/audio-control" ? "icon-button active" : "icon-button"}
            aria-label={t("player.audio")}
            title={t("player.audio")}
            aria-expanded={audioOpen}
            aria-haspopup="dialog"
            aria-controls="audio-quick-settings"
            onClick={() => setAudioOpen(!audioOpen)}
          >
            <AudioLines size={18} />
          </button>
          {audio.mounted && <AudioQuickSettings closing={audio.closing} connected muted={muted} onClose={() => setAudioOpen(false)} settings={settings} volume={volume} />}
        </div>
        <VolumeSlider settings={settings} showPercentage={settings.enabled && settings.showPercentage} />
        <button type="button" className="icon-button" title={t("localMusic.close")} aria-label={t("localMusic.close")} onClick={() => useLocalPlayback.getState().stop()}>
          <X size={18} aria-hidden="true" />
        </button>
      </section>
    </footer>
  );
}
