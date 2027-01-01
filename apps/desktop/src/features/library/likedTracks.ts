import { useMutation, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import type { MediaItem, Page } from "@luft/protocol-types";
import { useEffect, useMemo } from "react";
import { desktopApi } from "../../services/desktopApi";
import { usePlayerStore } from "../../stores/playerStore";
import { LIKED_URIS_KEY, useLikedTrackUris } from "./libraryQueries";

type LikedPages = InfiniteData<Page<MediaItem>>;

/** mock has no full list */
function loadedUris(client: QueryClient): string[] {
  const pages = client.getQueryData<LikedPages>(["library", "liked", "librespot"])?.pages
    ?? [client.getQueryData<Page<MediaItem> | null>(["library-cache", "liked", 0, 50])];
  return pages.flatMap((page) => page?.items.map((track) => track.uri) ?? []);
}

export function setLikedInCache(client: QueryClient, uri: string, saved: boolean): void {
  client.setQueryData<string[]>(LIKED_URIS_KEY, (current) => {
    if (!current) return current;
    const known = current.length ? current : loadedUris(client);
    if (known.includes(uri) === saved) return current;
    return saved ? [uri, ...known] : known.filter((entry) => entry !== uri);
  });
}

export function useLikedTracks() {
  const client = useQueryClient();
  const { data } = useLikedTrackUris();
  const known = useMemo(() => new Set(data?.length ? data : loadedUris(client)), [client, data]);

  const save = useMutation({
    mutationFn: ({ uri, saved }: { uri: string; saved: boolean }) => desktopApi.setTrackSaved(uri, saved),
    onMutate: async ({ uri, saved }) => {
      await client.cancelQueries({ queryKey: LIKED_URIS_KEY });
      setLikedInCache(client, uri, saved);
    },
    onError: (_error, { uri, saved }) => setLikedInCache(client, uri, !saved),
    onSettled: () => void client.invalidateQueries({ queryKey: ["library", "liked"] }),
  });

  return {
    isSaved: (uri: string) => known.has(uri),
    setSaved: (uri: string, saved: boolean) => save.mutateAsync({ uri, saved }),
  };
}

/** likes from player, hotkeys or phone */
export function useLikedFromPlayer(): void {
  const client = useQueryClient();
  useEffect(() => usePlayerStore.subscribe((state, before) => {
    const next = state.playback;
    const previous = before.playback;
    const uri = next?.currentItem?.uri;
    if (!next || !uri || uri !== previous?.currentItem?.uri || next.isSaved === previous.isSaved) return;
    setLikedInCache(client, uri, next.isSaved);
  }), [client]);
}
