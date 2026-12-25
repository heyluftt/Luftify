import { useQuery } from "@tanstack/react-query";
import type { EntitySummary } from "@luft/protocol-types";
import { Search, Shuffle, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { desktopApi } from "../../services/desktopApi";
import { t } from "../../i18n";
import { matchesEveryWord } from "../textMatch";
import type { ListenTogetherStatus, SharedQueueEdit } from "./listenTogetherTypes";
import { ROOM_QUEUE_LIMIT } from "./roomQueueBatch";
import { RoomCollectionRow, RoomSongRow } from "./RoomPickRows";
import { setRoomShuffle, useRoomShuffle } from "./roomShuffle";
import { roomAddFeedback, useRoomQueueAdd, type RoomAddSource } from "./useRoomQueueAdd";

const SHELF = 4;
const SEARCH_DELAY_MS = 350;
const FOUND_LISTS = 3;

export function RoomMusicPicker({ status, disabled, shelf: showShelf = true, onEdit }: {
  status: ListenTogetherStatus;
  disabled: boolean;
  /** off in the queue drawer: playlists only show up once you search */
  shelf?: boolean;
  onEdit: (edit: SharedQueueEdit) => void;
}) {
  const inputId = useId();
  const [input, setInput] = useState("");
  const [term, setTerm] = useState("");
  const [all, setAll] = useState(false);
  const shuffle = useRoomShuffle((state) => state.on);
  const { mutation } = useRoomQueueAdd();
  const filter = input.trim();
  useEffect(() => {
    if (filter.length < 2) { setTerm(""); return; }
    const timer = window.setTimeout(() => setTerm(filter), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [filter]);
  const playlists = useQuery({
    queryKey: ["shared-queue-playlists"],
    queryFn: async () => {
      const request = { offset: 0, limit: 200 };
      return (await desktopApi.cachedPlaylists(request).catch(() => null)) ?? desktopApi.playlists(request);
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
  const found = useQuery({
    queryKey: ["shared-queue-search", term],
    queryFn: ({ signal }) => desktopApi.search({ query: term, offset: 0, limit: 8 }, signal),
    enabled: term.length >= 2,
    staleTime: 30_000,
    retry: false,
  });
  const busy = disabled || mutation.isPending;
  const full = (status.queue?.items.length ?? 0) >= ROOM_QUEUE_LIMIT;
  const steer = status.hostConnected && (status.role === "host" || status.canControl === true);
  const searching = filter.length >= 2;
  const own = (playlists.data?.items ?? []).filter((item) => !filter || matchesEveryWord(filter, item.name));
  const shelf = searching ? own.slice(0, FOUND_LISTS) : !showShelf ? [] : all ? own : own.slice(0, SHELF);
  const pick = (source: RoomAddSource, play: boolean) => mutation.mutate({ source, play });
  const list = (entity: EntitySummary, detail?: string) =>
    <RoomCollectionRow key={entity.uri} entity={entity} detail={detail} disabled={busy} full={full} steer={steer} onPick={pick} />;
  const data = searching && term === filter ? found.data : undefined;
  const nothing = data && !data.tracks.length && !data.albums.length && !data.playlists.length && !shelf.length;
  const feedback = roomAddFeedback(mutation);

  return <section className="room-picker" aria-label={t("listen.picker.title")}>
    <div className="room-picker-bar">
      <label className="shared-queue-filter" htmlFor={inputId}><Search size={16} aria-hidden="true" />
        <input id={inputId} value={input} maxLength={160} autoComplete="off" spellCheck={false}
          placeholder={t("listen.picker.search")} aria-label={t("listen.picker.search")}
          onChange={(event) => setInput(event.currentTarget.value)} />
        {input && <button type="button" className="room-picker-clear" aria-label={t("listen.picker.clear")} onClick={() => setInput("")}><X size={14} aria-hidden="true" /></button>}
      </label>
      <button type="button" className="room-shuffle" aria-pressed={shuffle} title={t("listen.picker.shuffleHint")}
        onClick={() => setRoomShuffle(!shuffle)}><Shuffle size={15} aria-hidden="true" />{t("listen.picker.shuffle")}</button>
    </div>
    {feedback && <p className="room-add-status" role="status" data-error={mutation.isError || undefined}>{feedback}</p>}
    {!!shelf.length && <>
      <h3 className="shared-queue-group">{t("listen.sources.playlists")}</h3>
      <ul className="room-picks">{shelf.map((item) => list(item, item.library?.trackCount ? t("listen.sources.count", { n: item.library.trackCount }) : undefined))}</ul>
      {!searching && showShelf && own.length > SHELF && <button type="button" className="text-button room-picker-more" aria-expanded={all} onClick={() => setAll(!all)}>
        {all ? t("listen.picker.less") : t("listen.picker.more", { n: own.length })}
      </button>}
    </>}
    {!searching && showShelf && playlists.isError && <p className="room-picker-note" role="alert">{t("listen.sources.error")}</p>}
    {searching && (found.isFetching || term !== filter) && !data && <p className="room-picker-note" role="status">{t("listen.queueSearching")}</p>}
    {searching && found.isError && <p className="room-picker-note" role="alert">{t("listen.queueSearchError")}</p>}
    {nothing && <p className="room-picker-note">{t("listen.queueNoResults")}</p>}
    {!!data?.tracks.length && <>
      <h3 className="shared-queue-group">{t("listen.queueSongs")}</h3>
      <ul className="room-picks">{data.tracks.map((track) => <RoomSongRow key={track.uri} item={track} disabled={busy} full={full} steer={steer}
        onPlay={(song) => onEdit({ type: "playNow", track: song })} onAdd={(song) => onEdit({ type: "add", track: song })} />)}</ul>
    </>}
    {!!data?.albums.length && <>
      <h3 className="shared-queue-group">{t("listen.queueAlbums")}</h3>
      <ul className="room-picks">{data.albums.slice(0, FOUND_LISTS).map((album) => list(album))}</ul>
    </>}
    {!!data?.playlists.length && <>
      <h3 className="shared-queue-group">{t("listen.queuePlaylists")}</h3>
      <ul className="room-picks">{data.playlists.slice(0, FOUND_LISTS).map((playlist) => list(playlist))}</ul>
    </>}
  </section>;
}
