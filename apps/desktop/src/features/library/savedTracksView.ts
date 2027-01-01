import type { MediaItem } from "@luft/protocol-types";
import { useMemo, useState } from "react";
import { withoutDeadTracks } from "../entities/deadTrack";
import { matchesEveryWord } from "../textMatch";
import { LIKED_COLLECTION_URI } from "./libraryPresentation";
import { DEFAULT_PLAYLIST_SORT, sortPlaylistTracks, type PlaylistSort } from "./playlistSorting";

export function useSavedTracksView(tracks: MediaItem[]) {
  const [sort, setSort] = useState<PlaylistSort>(DEFAULT_PLAYLIST_SORT);
  const [query, setQuery] = useState("");
  const filtering = query.trim().length > 0;
  const visibleTracks = useMemo(
    () => sortPlaylistTracks(
      filtering
        ? tracks.filter((track) => matchesEveryWord(
          query,
          track.title,
          track.albumName,
          ...track.creators.map((creator) => creator.name),
        ))
        : tracks,
      sort,
    ),
    [filtering, query, sort, tracks],
  );
  return { sort, setSort, query, setQuery, filtering, visibleTracks };
}

export type SavedTracksView = ReturnType<typeof useSavedTracksView>;

export function likedPlaybackSelection(view: Pick<SavedTracksView, "filtering" | "visibleTracks">) {
  return {
    uri: view.filtering ? `spotify:search:${encodeURIComponent(LIKED_COLLECTION_URI)}` : LIKED_COLLECTION_URI,
    tracks: withoutDeadTracks(view.visibleTracks),
  };
}
