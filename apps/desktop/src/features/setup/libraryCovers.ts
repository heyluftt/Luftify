import type { EntitySummary, Page, PlaylistDetails } from "@luft/protocol-types";
import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { canonicalPlaylistUri } from "../entities/playlistSnapshot";
import { playlistHeroCover } from "../entities/playlistHero";
import { LIBRARY_SOURCE } from "../library/libraryQueries";

export const snapshotCover = (snapshot: PlaylistDetails) =>
  playlistHeroCover(snapshot.coverUri, undefined, snapshot.tracks.find((track) => track.coverUri)?.coverUri);

const lacksCover = (entry: EntitySummary, covers: Map<string, string>) =>
  !entry.coverUri && covers.has(canonicalPlaylistUri(entry.uri));

export function withCovers(entries: EntitySummary[], covers: Map<string, string>): EntitySummary[] {
  if (!entries.some((entry) => lacksCover(entry, covers))) return entries;
  return entries.map((entry) => lacksCover(entry, covers) ? { ...entry, coverUri: covers.get(canonicalPlaylistUri(entry.uri))! } : entry);
}

export function fillLibraryCovers(client: QueryClient, covers: Map<string, string>) {
  const key = ["library", "playlists", LIBRARY_SOURCE];
  const state = client.getQueryState<InfiniteData<Page<EntitySummary>>>(key);
  // writing would hide the error and stop its retry
  if (!state?.data || state.status !== "success") return;
  const pages = state.data.pages.map((page) => {
    const items = withCovers(page.items, covers);
    return items === page.items ? page : { ...page, items };
  });
  if (pages.every((page, index) => page === state.data!.pages[index])) return;
  client.setQueryData<InfiniteData<Page<EntitySummary>>>(key, { ...state.data, pages }, { updatedAt: state.dataUpdatedAt });
}
