import { Trash2, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../../i18n";
import { trackTitle } from "../entities/deadTrack";
import { REMOVAL_UNDO_MS, commitRemoval, undoRemoval, useRemovals, type Removal } from "../entities/pendingRemoval";
import { NoticeShell } from "./NoticeShell";

export function RemovalNotice() {
  const pending = useRemovals((state) => state.pending);
  const [shown, setShown] = useState<Removal>();
  useEffect(() => { if (pending) setShown(pending); }, [pending]);
  if (!shown) return null;
  const waiting = pending?.id === shown.id;
  return <NoticeShell key={shown.id} kind="playlist" ms={REMOVAL_UNDO_MS} gone={!waiting}
    onClose={() => { if (waiting) void commitRemoval(); setShown(undefined); }}
    actions={() => <div className="notice-actions">
      <button type="button" className="secondary-button" disabled={!waiting} onClick={undoRemoval}>
        <Undo2 size={15} aria-hidden="true" />{t("discovery.undo")}
      </button>
    </div>}>
    <span className="notice-face" data-symbol="" aria-hidden="true"><Trash2 size={18} /></span>
    <span className="notice-copy">
      <strong><b>{t("playlist.removed")}</b></strong>
      <small>{trackTitle(shown.track)}</small>
    </span>
  </NoticeShell>;
}
