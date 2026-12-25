import { ListStart, Play, Trash2 } from "lucide-react";
import { memo } from "react";
import { t } from "../../i18n";
import type { SharedQueueEdit, SharedQueueEntry } from "./listenTogetherTypes";
import { AddedBy, SharedTrackCover, SharedTrackDetails, trackDuration } from "./SharedTrackDisplay";

export interface QueueRowProps {
  entry: SharedQueueEntry;
  index: number;
  firstId: string;
  disabled: boolean;
  canPlay: boolean;
  /** The room only lets you edit your own songs, and this is someone else's. */
  locked: boolean;
  addedBy: string | undefined;
  avatar: string | null | undefined;
  onEdit: (edit: SharedQueueEdit) => void;
  onDrag: (id: string | null) => void;
  onDrop: (beforeId: string) => void;
}

/**
 * One waiting song. Room status arrives often (ping, drift, playback), so a
 * row only renders again when something it shows or points to changed.
 */
export const SharedQueueRow = memo(function SharedQueueRow({ entry, index, firstId, disabled: busy, canPlay, locked, addedBy, avatar, onEdit, onDrag, onDrop }: QueueRowProps) {
  const disabled = busy || locked;
  const name = entry.track.title ?? t("listen.untitledTrack");
  return <li draggable={!disabled} data-locked={locked || undefined}
    onDragStart={() => onDrag(entry.id)} onDragEnd={() => onDrag(null)}
    onDragOver={(event) => { if (!disabled) event.preventDefault(); }}
    onDrop={(event) => { event.preventDefault(); onDrop(entry.id); }}>
    <span className="shared-queue-number">{index + 1}</span>
    <SharedTrackCover track={entry.track} />
    <SharedTrackDetails track={entry.track} />
    <div className="shared-queue-tail">
      <span className="shared-queue-meta">
        <AddedBy name={addedBy} avatar={avatar} />
        <span className="shared-track-duration">{trackDuration(entry.track.durationMs)}</span>
      </span>
      <span className="shared-queue-actions">
        {canPlay && <button className="icon-button" type="button" disabled={busy} title={t("listen.selection.now")} aria-label={t("listen.selection.nowName", { name })} onClick={() => onEdit({ type: "playQueued", id: entry.id })}><Play size={16} /></button>}
        {index > 0 && <button className="icon-button" type="button" disabled={disabled} title={t("listen.queueToNext")} aria-label={t("listen.queueToNext")} onClick={() => onEdit({ type: "move", id: entry.id, beforeId: firstId })}><ListStart size={16} /></button>}
        <button className="icon-button" type="button" disabled={disabled} title={t("listen.queueRemove")} aria-label={t("listen.queueRemove")} onClick={() => onEdit({ type: "remove", id: entry.id })}><Trash2 size={16} /></button>
      </span>
    </div>
  </li>;
}, (a, b) => a.entry.id === b.entry.id && a.entry.track.uri === b.entry.track.uri && a.index === b.index
  && a.firstId === b.firstId && a.disabled === b.disabled && a.canPlay === b.canPlay && a.locked === b.locked
  && a.addedBy === b.addedBy && a.avatar === b.avatar
  && a.onEdit === b.onEdit && a.onDrag === b.onDrag && a.onDrop === b.onDrop);
