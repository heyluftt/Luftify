import { HardDrive, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { t } from "../../i18n";
import { QueueFeedback } from "../queue/QueueFeedback";
import { QueueSection } from "../queue/QueueSection";
import { formatQueueCount } from "../queue/queuePresentation";
import { localTrackFolder, useLocalPlayback } from "./localMusic";

const PAGE_SIZE = 80;

export function LocalQueueContent({ selection, compact = false }: {
  selection: NonNullable<ReturnType<typeof useLocalPlayback.getState>["selection"]>;
  compact?: boolean;
}) {
  const { id, tracks, index, track } = selection;
  const [limit, setLimit] = useState(PAGE_SIZE);
  const current = useRef<HTMLElement>(null);
  const focusCurrent = useRef(false);
  const upcoming = tracks.slice(index + 1, index + 1 + limit);
  const total = tracks.length - index - 1;

  useEffect(() => {
    if (!focusCurrent.current) return;
    focusCurrent.current = false;
    current.current?.focus();
  }, [id]);

  return (
    <>
      <QueueSection compact={compact} title={t("queue.nowPlaying")}>
        <article className={compact ? "queue-current queue-panel-current" : "queue-current"} ref={current} tabIndex={-1}>
          <div className="queue-current-cover">
            <span className="local-player-cover"><HardDrive size={23} aria-hidden="true" /></span>
          </div>
          <div className="queue-current-copy">
            <strong className="queue-current-title" title={track.name}>{track.name}</strong>
            <span className="queue-current-artist">{t("localMusic.title")}</span>
          </div>
        </article>
      </QueueSection>
      <QueueSection compact={compact} title={t("queue.upNext")} count={total ? formatQueueCount(upcoming.length, total) : undefined}>
        {upcoming.length ? (
          <ul className="local-music-list" aria-label={t("queue.list")}>
            {upcoming.map((entry, offset) => (
              <li key={entry.relativePath}>
                <button
                  type="button"
                  className="local-music-track"
                  aria-label={t("queue.playTrack", { title: entry.name })}
                  onClick={() => {
                    const playback = useLocalPlayback.getState();
                    if (playback.selection?.id !== id) return;
                    playback.play(tracks, index + offset + 1);
                    focusCurrent.current = useLocalPlayback.getState().selection?.id !== id;
                  }}
                >
                  <Play size={16} aria-hidden="true" />
                  <span className="local-music-track-copy">
                    <strong title={entry.name}>{entry.name}</strong>
                    <small title={entry.root + " / " + entry.relativePath}>{localTrackFolder(entry)}</small>
                  </span>
                  <span className="count-label">{entry.format.toUpperCase()}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <QueueFeedback kind="empty" compact={compact} />}
        {upcoming.length < total && (
          <button type="button" className="secondary-button" onClick={() => setLimit((value) => value + PAGE_SIZE)}>
            {t("localMusic.more")}
          </button>
        )}
      </QueueSection>
    </>
  );
}
