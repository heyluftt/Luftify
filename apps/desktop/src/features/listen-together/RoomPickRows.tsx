import type { EntitySummary, MediaItem } from "@luft/protocol-types";
import { ListPlus, Play, Plus } from "lucide-react";
import { AlbumArt } from "../../components/AlbumArt";
import { t } from "../../i18n";
import type { SharedTrack } from "./listenTogetherTypes";
import { sharedTrack } from "./roomQueueBatch";
import { SharedTrackCover, SharedTrackDetails } from "./SharedTrackDisplay";
import type { RoomAddSource } from "./useRoomQueueAdd";

export function RoomSongRow({ item, disabled, full, steer, onPlay, onAdd }: {
  item: MediaItem;
  disabled: boolean;
  full: boolean;
  steer: boolean;
  onPlay: (track: SharedTrack) => void;
  onAdd: (track: SharedTrack) => void;
}) {
  const track = sharedTrack(item);
  const name = item.title;
  const shown: SharedTrack = track ?? { provider: "spotify", uri: item.uri, title: item.title, artists: item.creators.map((artist) => artist.name) };
  return <li className="room-pick" data-off={!track || undefined}>
    <SharedTrackCover track={shown} />
    <SharedTrackDetails track={shown} />
    {steer && <button type="button" className="icon-button" disabled={disabled || !track} onClick={() => track && onPlay(track)}
      title={t("listen.selection.now")} aria-label={t("listen.selection.nowName", { name })}><Play size={16} aria-hidden="true" /></button>}
    <button type="button" className="icon-button room-pick-main" disabled={disabled || full || !track} onClick={() => track && onAdd(track)}
      title={t("listen.picker.queue")} aria-label={t("listen.picker.queueName", { name })}><Plus size={17} aria-hidden="true" /></button>
  </li>;
}

export function RoomCollectionRow({ entity, detail, disabled, full, steer, onPick }: {
  entity: EntitySummary;
  detail?: string | undefined;
  disabled: boolean;
  full: boolean;
  steer: boolean;
  onPick: (source: RoomAddSource, play: boolean) => void;
}) {
  const source = { uri: entity.uri, name: entity.name };
  const line = detail ?? entity.subtitle;
  return <li className="room-pick">
    <span className="shared-track-cover" aria-hidden="true"><AlbumArt title={entity.name} image={entity.coverUri} size="tiny" /></span>
    <div className="shared-queue-track"><strong title={entity.name}>{entity.name}</strong>
      {line && <span className="shared-track-artists">{line}</span>}</div>
    {steer && <button type="button" className="icon-button room-pick-main" disabled={disabled} onClick={() => onPick(source, true)}
      title={t("listen.picker.play")} aria-label={t("listen.picker.playName", { name: entity.name })}><Play size={16} aria-hidden="true" /></button>}
    <button type="button" className={steer ? "icon-button" : "icon-button room-pick-main"} disabled={disabled || full} onClick={() => onPick(source, false)}
      title={t("listen.picker.queue")} aria-label={t("listen.picker.queueName", { name: entity.name })}><ListPlus size={17} aria-hidden="true" /></button>
  </li>;
}
