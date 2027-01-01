import type { MediaItem, PlaylistDetails } from "@luft/protocol-types";
import { create } from "zustand";
import { trackActionErrorMessage } from "../../components/track-actions/actionError";
import { queryClient } from "../../queryClient";
import { desktopApi } from "../../services/desktopApi";
import { t } from "../../i18n";
import { showFlash } from "../notices/flash";
import { trackTitle } from "./deadTrack";
import { matchesPlaylistSnapshotQuery, withoutPlaylistTrack, withoutPlaylistUri } from "./playlistMutations";
import { canonicalPlaylistUri } from "./playlistSnapshot";

export const REMOVAL_UNDO_MS = 8_000;
// notice clock stops on hover and when minimized
const LONGEST_WAIT_MS = 30_000;

export interface Removal {
  id: number;
  playlistUri: string;
  track: MediaItem;
  everyCopy: boolean;
}

interface RemovalState {
  pending?: Removal | undefined;
  sending: Removal[];
}

export const useRemovals = create<RemovalState>(() => ({ sending: [] }));

let lastId = 0;
let timer: number | undefined;
let sent: Promise<unknown> = Promise.resolve();

export function removeLater(removal: Omit<Removal, "id">): void {
  void commitRemoval();
  useRemovals.setState({ pending: { ...removal, id: ++lastId } });
  tellBackend(removal);
  timer = window.setTimeout(() => void commitRemoval(), LONGEST_WAIT_MS);
}

export function undoRemoval(): void {
  window.clearTimeout(timer);
  useRemovals.setState({ pending: undefined });
  tellBackend(null);
}

export async function commitRemoval(playlistUri?: string): Promise<void> {
  const { pending } = useRemovals.getState();
  if (pending && (!playlistUri || canonicalPlaylistUri(playlistUri) === pending.playlistUri)) {
    sent = Promise.all([sent, send(pending)]);
  }
  await sent;
}

async function send(pending: Removal): Promise<void> {
  window.clearTimeout(timer);
  useRemovals.setState(({ sending }) => ({ pending: undefined, sending: [...sending, pending] }));
  const { track } = pending;
  try {
    await desktopApi.removeTrackFromPlaylist(pending.playlistUri, track.playlistEntryId ?? "", track.uri);
    await forget(pending);
  } catch (error) {
    showFlash({
      tone: "error",
      title: t("playlist.removeFailed", { title: trackTitle(track) }),
      text: trackActionErrorMessage(error),
    });
  }
  useRemovals.setState(({ sending }) => ({ sending: sending.filter((entry) => entry.id !== pending.id) }));
  if (!useRemovals.getState().pending) tellBackend(null);
}

export function withoutRemoved<T extends PlaylistDetails | undefined>(details: T, playlistUri: string, { pending, sending }: RemovalState): T {
  const removals = [...sending, ...(pending ? [pending] : [])].filter((entry) => entry.playlistUri === playlistUri);
  return removals.reduce<T>((current, removal) => current && without(current, removal) as T, details);
}

const without = (details: PlaylistDetails, { track, everyCopy }: Removal) =>
  everyCopy ? withoutPlaylistUri(details, track.uri) : withoutPlaylistTrack(details, track);

async function forget(removal: Removal): Promise<void> {
  const predicate = (query: { queryKey: readonly unknown[] }) => matchesPlaylistSnapshotQuery(query.queryKey, removal.playlistUri);
  // a load from before would bring the song back
  await queryClient.cancelQueries({ predicate });
  queryClient.setQueriesData<PlaylistDetails | null>({ predicate }, (current) => current && without(current, removal));
}

// sent on quit
function tellBackend(removal: Omit<Removal, "id"> | null): void {
  void desktopApi.setPendingRemoval(removal && {
    playlistUri: removal.playlistUri,
    playlistEntryId: removal.track.playlistEntryId ?? "",
    trackUri: removal.track.uri,
  }).catch(() => undefined);
}
