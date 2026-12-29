import type { AlbumDetails } from "@luft/protocol-types";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { desktopApi } from "../../services/desktopApi";

const EXTRAS = { staleTime: 30 * 60_000, gcTime: 60 * 60_000, retry: 1, retryDelay: 1_500 };

export function artistOverviewQuery(uri: string) {
  return queryOptions({
    queryKey: ["artist-overview", uri],
    queryFn: () => desktopApi.artistOverview(uri),
    ...EXTRAS,
  });
}

export function useArtistOverview(uri: string, enabled: boolean) {
  return useQuery({ ...artistOverviewQuery(uri), enabled });
}

export function useAlbumExtras(uri: string, enabled: boolean) {
  return useQuery({
    queryKey: ["album-extras", uri],
    queryFn: () => desktopApi.albumExtras(uri),
    enabled,
    ...EXTRAS,
  }).data;
}

export function withPlayCounts(
  details: AlbumDetails | undefined,
  counts: Record<string, number> | undefined,
): AlbumDetails | undefined {
  if (!details || !counts) return details;
  return {
    ...details,
    tracks: details.tracks.map((track) => {
      const playCount = counts[track.uri];
      return playCount === undefined ? track : { ...track, playCount };
    }),
  };
}
