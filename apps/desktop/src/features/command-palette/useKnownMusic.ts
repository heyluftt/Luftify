import type { EntitySummary, MediaItem } from "@luft/protocol-types";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { desktopApi } from "../../services/desktopApi";
import { LIKED_COLLECTION_URI } from "../library/libraryPresentation";
import { loadRecentlyPlayed, RECENTLY_PLAYED_QUERY_KEY } from "../recent/recentApi";
import { recentTrackDays } from "../recent/recentTracks";
import { buildKnownMusic, type KnownMusic, type KnownSource } from "./knownMusic";

const PLAYLISTS = 8;

/** songs already on this machine, so they show up while typing */
export function useKnownMusic(open: boolean, liked: MediaItem[] | undefined, playlists: EntitySummary[]): KnownMusic {
  const recent = useQuery({ queryKey: RECENTLY_PLAYED_QUERY_KEY, queryFn: loadRecentlyPlayed, enabled: open, retry: false });
  const uris = playlists.slice(0, PLAYLISTS).map((entry) => entry.uri);
  const stored = useQuery({
    queryKey: ["command-palette", "stored-songs", uris],
    queryFn: async () => {
      const sources: KnownSource[] = [];
      for (const uri of uris) {
        const snapshot = await desktopApi.cachedPlaylistSnapshot(uri).catch(() => null);
        if (snapshot?.tracks.length) sources.push({ tracks: snapshot.tracks, contextUri: uri, passing: true });
      }
      return sources;
    },
    enabled: open && uris.length > 0,
    staleTime: 10 * 60_000,
    gcTime: 10 * 60_000,
    retry: false,
  });
  return useMemo(() => buildKnownMusic([
    { tracks: recentTrackDays(recent.data ?? []).flatMap((day) => day.entries.map((entry) => entry.item)) },
    { tracks: liked ?? [], contextUri: LIKED_COLLECTION_URI },
    ...(stored.data ?? []),
  ]), [liked, recent.data, stored.data]);
}
