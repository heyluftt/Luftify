import type { ArtistRelease } from "@luft/protocol-types";
import { useQuery } from "@tanstack/react-query";
import { useStarting } from "../../layouts/useStarting";
import { desktopApi } from "../../services/desktopApi";
import { useAutoMixes } from "../discovery/autoMixes";
import { useTasteHides } from "../taste/tasteHides";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";

export const NEW_RELEASES_KEY = ["home", "new-releases", "taste"];

export function useHomeNewReleases(enabled = true, pollEmpty = true) {
  const { engineReady } = usePlaybackEngine();
  // half a library would give half a list, kept for an hour
  const canFetch = !useStarting() && engineReady;

  return useQuery({
    queryKey: NEW_RELEASES_KEY,
    queryFn: () => desktopApi.newReleases(useTasteHides.getState().artists.map(({ uri }) => uri), useAutoMixes.getState().unheard),
    enabled: canFetch && enabled,
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
    retry: false,
    refetchInterval: (query) => {
      const releases = query.state.data as ArtistRelease[] | undefined;
      if (!pollEmpty || releases?.length) return false;
      // A rate-limited request fails instead of returning an empty page;
      // counting only empty answers kept the retry at 10 s forever.
      return emptyReleasesRetryMs(query.state.dataUpdateCount + query.state.errorUpdateCount);
    },
  });
}

const EMPTY_RETRY_BASE_MS = 10_000;
const EMPTY_RETRY_MAX_MS = 10 * 60_000;

/**
 * An empty page usually means Spotify rate-limited the catalog search (429).
 * Retrying every 10 s kept that limit hot and slowed playback requests on the
 * same session, so each further empty answer doubles the wait.
 */
export function emptyReleasesRetryMs(emptyAnswers: number): number {
  const doublings = Math.min(Math.max(emptyAnswers - 1, 0), 6);
  return Math.min(EMPTY_RETRY_BASE_MS * 2 ** doublings, EMPTY_RETRY_MAX_MS);
}
