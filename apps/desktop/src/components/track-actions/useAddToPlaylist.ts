import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { EntitySummary, MediaItem, PlaylistDetails } from "@luft/protocol-types";
import { useState } from "react";
import { withoutDeadTracks } from "../../features/entities/deadTrack";
import { commitRemoval } from "../../features/entities/pendingRemoval";
import { matchesPlaylistSnapshotQuery, withAddedPlaylistTrack } from "../../features/entities/playlistMutations";
import { canonicalPlaylistUri } from "../../features/entities/playlistSnapshot";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import { playlistsContainingTrack } from "./playlistPicker";
import type { RunTrackAction } from "./trackActionTypes";

export function useAddToPlaylist({ tracks, load, runAction }: {
  tracks: MediaItem[];
  /** when `tracks` is only the first page */
  load?: (() => Promise<MediaItem[]>) | undefined;
  runAction: RunTrackAction;
}) {
  const client = useQueryClient();
  const [duplicate, setDuplicate] = useState<EntitySummary>();

  const add = async (playlist: EntitySummary, confirmed = false) => {
    await commitRemoval(playlist.uri);
    // Spotify adds a second copy silently; ask first when the cache knows it.
    const canonical = canonicalPlaylistUri(playlist.uri);
    if (!confirmed && tracks.some((track) => playlistsContainingTrack(client, track.uri).has(canonical))) {
      setDuplicate(playlist);
      return;
    }
    setDuplicate(undefined);
    await runAction(playlist.uri, async () => {
      const added = withoutDeadTracks(load ? await load() : tracks);
      const [only] = added;
      if (only && added.length === 1) await desktopApi.addTrackToPlaylist(playlist.uri, only.uri);
      else await desktopApi.addTracksToPlaylist(playlist.uri, added.map((track) => track.uri));
      patchSnapshots(client, playlist.uri, added);
      await client.invalidateQueries({
        predicate: (query) => query.queryKey[0] === "playlist-snapshot" && matchesPlaylistSnapshotQuery(query.queryKey, playlist.uri),
      });
    }, t("playlistPicker.added", { name: playlist.name }));
  };

  return { add, duplicate, cancelDuplicate: () => setDuplicate(undefined) };
}

function patchSnapshots(client: QueryClient, playlistUri: string, tracks: MediaItem[]) {
  client.setQueriesData<PlaylistDetails>(
    { predicate: (query) => matchesPlaylistSnapshotQuery(query.queryKey, playlistUri) },
    (current) => current && tracks.reduceRight(withAddedPlaylistTrack, current),
  );
}
