import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { t } from "../../i18n";
import { exitProps } from "../../components/ui/usePresence";
import { useModalDialog } from "../friends/profile/useModalDialog";

/** The frame the playlist dialogs share: title, close, content. */
export function PlaylistDialog({ id, title, closing, onClose, children }: { id: string; title: string; closing: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLElement>(null);
  useModalDialog(dialog, onClose, !closing);
  return createPortal(<div {...exitProps(closing)} className="friend-profile-layer" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialog} className="playlist-dialog" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" className="icon-button" onClick={onClose} title={t("playlists.close")} aria-label={t("playlists.close")}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      {children}
    </section>
  </div>, document.body);
}
