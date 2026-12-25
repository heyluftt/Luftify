import { useCallback, useId, useRef, useState } from "react";
import { t } from "../../i18n";
import { formatListeningTime } from "../analytics/analyticsFormatting";
import type { ListenTogetherStatus, SharedQueueEdit } from "./listenTogetherTypes";
import { queueSegments, type IndexedEntry } from "./queueSegments";
import { SharedQueueGroupBlock } from "./SharedQueueGroupBlock";
import { SharedQueueRow } from "./SharedQueueRow";

export function RoomQueueList({ status, disabled, onEdit }: { status: ListenTogetherStatus; disabled: boolean; onEdit: (edit: SharedQueueEdit) => void }) {
  const titleId = useId();
  const dragId = useRef<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const items = status.queue?.items ?? [];
  const steer = status.role === "host" || status.canControl === true;
  const onDrag = useCallback((id: string | null) => { dragId.current = id; }, []);
  const onDrop = useCallback((beforeId: string) => {
    const id = dragId.current;
    dragId.current = null;
    if (id && id !== beforeId) onEdit({ type: "move", id, beforeId });
  }, [onEdit]);
  // own songs only: guests cant touch what others added
  const editsAll = status.role === "host" || status.queuePolicy !== "ownSongs";
  const locked = (addedById: string | undefined) => !editsAll && addedById !== status.youId;
  const totalMs = items.reduce((sum, entry) => sum + (entry.track.durationMs ?? 0), 0);
  const people = new Map(status.participants.map((person) => [person.id, person]));

  const row = ({ entry, index }: IndexedEntry) => {
    const person = entry.addedById ? people.get(entry.addedById) : undefined;
    return <SharedQueueRow key={entry.id} entry={entry} index={index} firstId={items[0]!.id}
      disabled={disabled} locked={locked(entry.addedById)} canPlay={steer && status.hostConnected}
      addedBy={person?.displayName || entry.addedByName || undefined} avatar={person?.avatarUri}
      onEdit={onEdit} onDrag={onDrag} onDrop={onDrop} />;
  };

  return <section className="room-queue" aria-labelledby={titleId}>
    <div className="room-queue-head">
      <h2 id={titleId}>{t("listen.queueNext")}</h2>
      {!!items.length && <span>{t("listen.queueSummary", { n: items.length, time: formatListeningTime(totalMs) })}</span>}
      {steer && !!items.length && <button type="button" className="text-button" disabled={disabled} onClick={() => setConfirmClear(true)}>{t("listen.queueClear")}</button>}
    </div>
    {confirmClear && !!items.length && <div className="shared-queue-confirm" role="group">
      <p>{t("listen.queueClearConfirm", { n: items.length })}</p>
      <button type="button" className="secondary-button" onClick={() => setConfirmClear(false)}>{t("listen.queueCancel")}</button>
      <button type="button" className="secondary-button danger" disabled={disabled}
        onClick={() => { onEdit({ type: "clear" }); setConfirmClear(false); }}>{t("listen.queueClear")}</button>
    </div>}
    {!items.length ? <p className="shared-queue-empty">{t("listen.queueEmpty")}</p> : <ol className="shared-queue-list">
      {queueSegments(items).map((segment) => {
        if (segment.kind === "song") return row(segment.item);
        const ids = segment.items.map(({ entry }) => entry.id);
        const owner = segment.items[0]!.entry;
        return <SharedQueueGroupBlock key={`${segment.group.id}-${ids[0]}`} group={segment.group} items={segment.items}
          first={segment.items[0]!.index === 0} disabled={disabled} locked={segment.items.some(({ entry }) => locked(entry.addedById))}
          addedBy={(owner.addedById && people.get(owner.addedById)?.displayName) || owner.addedByName || undefined}
          onShuffle={() => onEdit({ type: "shuffleGroup", id: segment.group.id })}
          onNext={() => onEdit({ type: "moveMany", ids, beforeId: items[0]!.id })}
          onRemove={() => onEdit({ type: "removeMany", ids })}
          renderRow={row} />;
      })}
    </ol>}
  </section>;
}
