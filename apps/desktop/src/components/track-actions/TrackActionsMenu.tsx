import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { MediaItem } from "@luft/protocol-types";
import {
  Disc3,
  Heart,
  ListMusic,
  ListPlus,
  ListStart,
  LoaderCircle,
  MicVocal,
  Share2,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { artistDestination, ArtistLinks } from "../entity/ArtistLinks";
import { albumDestination } from "../../features/entities/mediaDestinations";
import { spotifyOpenUrl } from "../../features/entities/spotifyLinks";
import { QUEUE_QUERY_KEY } from "../../features/queue/queueQueries";
import { isLibrespotPlaybackReady } from "../../features/spotify/librespotCapabilities";
import { useLikedTracks } from "../../features/library/likedTracks";
import { useOptionalCapability } from "../../features/spotify/useEngineCapability";
import { usePlaybackEngine } from "../../features/playback/usePlaybackEngine";
import { desktopApi } from "../../services/desktopApi";
import { isDeadTrack, trackTitle } from "../../features/entities/deadTrack";
import { t } from "../../i18n";
import { usePlayerStore } from "../../stores/playerStore";
import { findFocusTrackIndex } from "../trackFocus";
import { AddToPlaylistPicker } from "./AddToPlaylistPicker";
import { TrackActionFeedback } from "./TrackActionFeedback";
import type { TrackMenuNavigate } from "./trackActionTypes";
import { TrackCreditsView } from "./TrackCreditsView";
import { TrackShareView } from "./TrackShareView";
import { useAddToPlaylist } from "./useAddToPlaylist";
import { useMenuDismiss } from "./useMenuDismiss";
import { useRunTrackAction } from "./useRunTrackAction";
import { useTrackMenuPosition } from "./useTrackMenuPosition";
import { useExit } from "../ui/usePresence";
import { RoomSelectionActions } from "../../features/listen-together/RoomSelectionActions";
import { useRoomSelectionIntent } from "../../features/listen-together/roomSelectionIntent";

export type TrackActionsView = "actions" | "playlists" | "share" | "credits";

interface TrackActionsMenuProps {
  track: MediaItem;
  position: { x: number; y: number };
  initialView: TrackActionsView;
  canQueue: boolean;
  /** goes with `onSavedChange` */
  saved?: boolean | undefined;
  onSavedChange?:
    | ((uri: string, saved: boolean) => void)
    | undefined;
  onRemoveFromPlaylist?: (() => void | Promise<void>) | undefined;
  onRemoveFromQueue?: (() => void | Promise<void>) | undefined;
  onClose: () => void;
}

const CLOSING_ACTIONS = ["remove-playlist", "remove-queue"];

export function TrackActionsMenu({
  track,
  position,
  initialView,
  canQueue,
  saved: givenSaved,
  onSavedChange,
  onRemoveFromPlaylist,
  onRemoveFromQueue,
  onClose,
}: TrackActionsMenuProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { engineReady } = usePlaybackEngine();
  const menuRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<TrackActionsView>(initialView);
  const liked = useLikedTracks();
  const saved = onSavedChange ? givenSaved === true : liked.isSaved(track.uri);
  const isPlaying = usePlayerStore((state) => {
    const current = state.playback?.currentItem;
    return current ? findFocusTrackIndex([track], current.uri, current) === 0 : false;
  });

  const connected = engineReady;
  const like = useOptionalCapability("player.like");
  const queueAdd = useOptionalCapability("queue.add");
  const inRoom = useRoomSelectionIntent() !== "none";
  const playlistModify = useOptionalCapability("playlist.modify");
  const dead = isDeadTrack(track);
  const showLike = !dead && like.show;
  const showQueue = !dead && (inRoom || (canQueue && queueAdd.show));
  const showPlaylistAdd = !dead && playlistModify.show;
  const album = albumDestination(track);
  const firstArtist = track.creators.find((creator) => creator.name.trim());
  const artist = firstArtist ? artistDestination(firstArtist) : undefined;
  const webUrl = spotifyOpenUrl(track.uri);

  const menuStyle = useTrackMenuPosition(menuRef, position);
  const { open, exit, close, reopen } = useExit(onClose);
  useMenuDismiss(menuRef, open, close);
  const { run: runAction, pending: pendingAction, feedback, clear } = useRunTrackAction(CLOSING_ACTIONS, close);
  const tracks = useMemo(() => [track], [track]);
  const { add: addToPlaylist, duplicate, cancelDuplicate } = useAddToPlaylist({ tracks, runAction });
  // opened again while the old one is still fading
  useEffect(() => {
    reopen();
    setView(initialView);
    clear();
    cancelDuplicate();
  }, [initialView, position, reopen]);

  const queueAction = (next: boolean) => runAction(
    next ? "queue-next" : "queue",
    async () => {
      await (next ? desktopApi.addTracksToQueue([track], true) : desktopApi.addToQueue(track.uri, track));
      await queryClient.invalidateQueries({ queryKey: QUEUE_QUERY_KEY });
    },
    t(next ? "trackActions.addedNext" : "trackActions.addedQueue"),
  );

  const go: TrackMenuNavigate = (path, summary) => {
    if (summary) {
      navigate(path, { state: summary });
    } else {
      navigate(path);
    }
    close();
  };

  return createPortal(
    <div
      {...exit}
      ref={menuRef}
      className="track-actions-menu"
      data-view={view}
      style={menuStyle}
      role="dialog"
      aria-label={t("trackActions.label", { title: trackTitle(track) })}
    >
      <header className="track-actions-menu-header">
        <span>
          <strong>{trackTitle(track)}</strong>
          <ArtistLinks
            className="track-actions-menu-artists"
            creators={track.creators}
          />
        </span>
        <button
          type="button"
          className="track-actions-close"
          aria-label={t("trackActions.close")}
          onClick={close}
        >
          <X size={16} />
        </button>
      </header>

      {view === "actions" && (
        <div className="track-actions-menu-list">
          {showQueue && (
            <ActionGroup>
              {inRoom ? <RoomSelectionActions track={track} runAction={runAction} pending={Boolean(pendingAction)} /> : <>
              <button
                type="button"
                disabled={!connected || !queueAdd.enabled || Boolean(pendingAction)}
                onClick={() => void queueAction(true)}
              >
                <ListStart size={16} />
                {t("trackActions.addNext")}
              </button>
              <button
                type="button"
                disabled={!connected || !queueAdd.enabled || Boolean(pendingAction)}
                onClick={() => void queueAction(false)}
              >
                <ListMusic size={16} />
                {t("trackActions.addQueue")}
              </button>
              </>}
            </ActionGroup>
          )}

          <ActionGroup>
            {showLike && (
              <button
                type="button"
                disabled={!connected || !like.enabled || pendingAction === "saved"}
                onClick={() =>
                  void runAction(
                    "saved",
                    () =>
                      onSavedChange
                        ? onSavedChange(track.uri, !saved)
                        : liked.setSaved(track.uri, !saved),
                    t(saved ? "trackActions.unliked" : "trackActions.liked"),
                  )
                }
              >
                <Heart size={16} fill={saved ? "currentColor" : "none"} />
                {t(saved ? "trackActions.unlike" : "trackActions.like")}
              </button>
            )}
            {showPlaylistAdd && (
              <button
                type="button"
                disabled={!connected || !playlistModify.enabled}
                onClick={() => setView("playlists")}
              >
                <ListPlus size={16} />
                {t("trackActions.addPlaylist")}
              </button>
            )}
            {onRemoveFromPlaylist && (
              <button
                type="button"
                className="track-actions-danger"
                disabled={!connected || pendingAction === "remove-playlist"}
                onClick={() =>
                  void runAction(
                    "remove-playlist",
                    onRemoveFromPlaylist,
                    t("trackActions.removedPlaylist"),
                  )
                }
              >
                {pendingAction === "remove-playlist" ? (
                  <LoaderCircle size={16} className="spin" />
                ) : (
                  <Trash2 size={16} />
                )}
                {t("trackActions.removePlaylist")}
              </button>
            )}
            {onRemoveFromQueue && (
              <button
                type="button"
                className="track-actions-danger"
                disabled={!connected || pendingAction === "remove-queue"}
                onClick={() =>
                  void runAction(
                    "remove-queue",
                    onRemoveFromQueue,
                    t("trackActions.removedQueue"),
                  )
                }
              >
                {pendingAction === "remove-queue" ? (
                  <LoaderCircle size={16} className="spin" />
                ) : (
                  <Trash2 size={16} />
                )}
                {t("trackActions.removeQueue")}
              </button>
            )}
          </ActionGroup>

          {!dead && <><ActionGroup>
            {album && (
              <button
                type="button"
                onClick={() => go(album.path, album.summary)}
              >
                <Disc3 size={16} />
                {t("trackActions.album")}
              </button>
            )}
            {artist && (
              <button
                type="button"
                onClick={() => go(artist.path, artist.summary)}
              >
                <User size={16} />
                {t("trackActions.artist")}
              </button>
            )}
            {isPlaying && (
              <button type="button" onClick={() => go("/lyrics")}>
                <MicVocal size={16} />
                {t("trackActions.lyrics")}
              </button>
            )}
          </ActionGroup>

          <ActionGroup>
            <button type="button" onClick={() => setView("credits")}>
              <Users size={16} />
              {t("trackActions.credits")}
            </button>
            <button type="button" onClick={() => setView("share")}>
              <Share2 size={16} />
              {t("trackActions.share")}
            </button>
          </ActionGroup></>}
        </div>
      )}

      {view === "playlists" && (
        <AddToPlaylistPicker
          tracks={tracks}
          duplicate={duplicate}
          onConfirmDuplicate={(playlist) => void addToPlaylist(playlist, true)}
          onCancelDuplicate={cancelDuplicate}
          verifiedOnly
          pendingPlaylistUri={pendingAction}
          onBack={() => { cancelDuplicate(); setView("actions"); }}
          onSelect={(playlist) => void addToPlaylist(playlist)}
        />
      )}

      {view === "share" && (
        <TrackShareView
          track={track}
          webUrl={webUrl}
          pendingAction={pendingAction}
          runAction={runAction}
          onBack={() => setView("actions")}
        />
      )}

      {view === "credits" && (
        <TrackCreditsView
          track={track}
          webUrl={webUrl}
          runAction={runAction}
          go={go}
          onBack={() => setView("actions")}
        />
      )}

      {!duplicate && <TrackActionFeedback feedback={feedback} />}
    </div>,
    document.body,
  );
}

function ActionGroup({ children }: { children: ReactNode }) {
  return <div className="track-actions-group">{children}</div>;
}
