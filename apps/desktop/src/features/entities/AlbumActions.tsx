import type { MediaItem } from "@luft/protocol-types";
import { useQueryClient } from "@tanstack/react-query";
import { ListMusic, ListPlus, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { trackActionErrorMessage } from "../../components/track-actions/actionError";
import { PlaylistMenu } from "../../components/track-actions/PlaylistMenu";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import { collection } from "../listen-together/roomQueueBatch";
import { useRoomSelectionIntent } from "../listen-together/roomSelectionIntent";
import { showFlash } from "../notices/flash";
import { QUEUE_QUERY_KEY } from "../queue/queueQueries";
import { useOptionalCapability } from "../spotify/useEngineCapability";
import { withoutDeadTracks } from "./deadTrack";

export function AlbumActions({ uri, name, tracks, complete }: {
  uri: string;
  name: string;
  tracks: MediaItem[];
  complete: boolean;
}) {
  const client = useQueryClient();
  const inRoom = useRoomSelectionIntent() !== "none";
  const queueAdd = useOptionalCapability("queue.add");
  const modify = useOptionalCapability("playlist.modify");
  const [queueing, setQueueing] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number }>();
  const load = complete ? undefined : async () => (await collection(uri)).tracks;

  const enqueue = async () => {
    setQueueing(true);
    try {
      const whole = withoutDeadTracks(load ? await load() : tracks).filter((track) => track.playable !== false);
      await desktopApi.addTracksToQueue(whole, false);
      await client.invalidateQueries({ queryKey: QUEUE_QUERY_KEY });
      showFlash({ tone: "done", title: t("queue.added"), text: name });
    } catch (error) {
      showFlash({ tone: "error", title: t("queue.addFailed"), text: trackActionErrorMessage(error) });
    } finally {
      setQueueing(false);
    }
  };

  return <>
    {!inRoom && queueAdd.show && (
      <button type="button" className="hero-side-button" disabled={!queueAdd.enabled || queueing} aria-busy={queueing}
        aria-label={t("entity.queueName", { name })} title={t("trackActions.addQueue")} onClick={() => void enqueue()}>
        {queueing ? <LoaderCircle size={19} className="spin" aria-hidden="true" /> : <ListMusic size={19} aria-hidden="true" />}
      </button>
    )}
    {modify.show && (
      <button type="button" className="hero-side-button" disabled={!modify.enabled} aria-haspopup="dialog"
        aria-label={t("entity.playlistName", { name })} title={t("trackActions.addPlaylist")}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          setMenu({ x: box.left, y: box.bottom + 8 });
        }}>
        <ListPlus size={19} aria-hidden="true" />
      </button>
    )}
    {menu && <PlaylistMenu title={name} tracks={tracks} load={load} position={menu} onClose={() => setMenu(undefined)} />}
  </>;
}
