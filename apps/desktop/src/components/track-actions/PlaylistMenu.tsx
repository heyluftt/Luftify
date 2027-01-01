import type { MediaItem } from "@luft/protocol-types";
import { X } from "lucide-react";
import { useRef } from "react";
import { createPortal } from "react-dom";
import { t } from "../../i18n";
import { useExit } from "../ui/usePresence";
import { AddToPlaylistPicker } from "./AddToPlaylistPicker";
import { TrackActionFeedback } from "./TrackActionFeedback";
import { useAddToPlaylist } from "./useAddToPlaylist";
import { useMenuDismiss } from "./useMenuDismiss";
import { useRunTrackAction } from "./useRunTrackAction";
import { useTrackMenuPosition } from "./useTrackMenuPosition";

export function PlaylistMenu({ title, tracks, load, position, onClose }: {
  title: string;
  tracks: MediaItem[];
  load?: (() => Promise<MediaItem[]>) | undefined;
  position: { x: number; y: number };
  onClose: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const style = useTrackMenuPosition(menu, position);
  const { open, exit, close } = useExit(onClose);
  useMenuDismiss(menu, open, close);
  const action = useRunTrackAction();
  const { add, duplicate, cancelDuplicate } = useAddToPlaylist({ tracks, load, runAction: action.run });

  return createPortal(
    <div {...exit} ref={menu} className="track-actions-menu" data-view="playlists" style={style} role="dialog"
      aria-label={t("entity.playlistName", { name: title })}>
      <header className="track-actions-menu-header">
        <span>
          <strong>{title}</strong>
          <small className="track-actions-menu-artists">{t("trackActions.addPlaylist")}</small>
        </span>
        <button type="button" className="track-actions-close" aria-label={t("trackActions.close")} onClick={close}>
          <X size={16} />
        </button>
      </header>
      <AddToPlaylistPicker
        tracks={tracks}
        duplicate={duplicate}
        onConfirmDuplicate={(playlist) => void add(playlist, true)}
        onCancelDuplicate={cancelDuplicate}
        verifiedOnly
        pendingPlaylistUri={action.pending}
        onSelect={(playlist) => void add(playlist)}
      />
      {!duplicate && <TrackActionFeedback feedback={action.feedback} />}
    </div>,
    document.body,
  );
}
