import type { MediaItem, PlaylistDetails } from "@luft/protocol-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commitRemoval, removeLater, undoRemoval, useRemovals, withoutRemoved } from "../src/features/entities/pendingRemoval";
import { useFlash } from "../src/features/notices/flash";
import { queryClient } from "../src/queryClient";
import { desktopApi } from "../src/services/desktopApi";

const PLAYLIST = "spotify:playlist:night";
const KEY = ["playlist-snapshot", "librespot", PLAYLIST];

const song = (id: string): MediaItem => ({
  uri: `spotify:track:${id}`, source: "spotify", itemType: "track", title: id, creators: [], explicit: false, playable: true,
});
const playlist = (...ids: string[]): PlaylistDetails => ({
  uri: PLAYLIST, name: "Night", tracks: ids.map(song), offset: 0, limit: 100, total: ids.length, hasMore: false,
});
const shown = (details: PlaylistDetails) => withoutRemoved(details, PLAYLIST, useRemovals.getState()).tracks.map((track) => track.title);

describe("removing a song from a playlist", () => {
  const tell = vi.spyOn(desktopApi, "setPendingRemoval");
  const remove = vi.spyOn(desktopApi, "removeTrackFromPlaylist");

  beforeEach(() => {
    vi.useFakeTimers();
    tell.mockReset().mockResolvedValue();
    remove.mockReset().mockResolvedValue();
    queryClient.setQueryData(KEY, playlist("a", "b", "a"));
  });
  afterEach(() => {
    undoRemoval();
    useFlash.setState({ flash: undefined });
    queryClient.clear();
    vi.useRealTimers();
  });

  it("hides the song at once and brings it back", () => {
    removeLater({ playlistUri: PLAYLIST, track: song("a"), everyCopy: true });
    expect(shown(playlist("a", "b", "a"))).toEqual(["b"]);
    expect(tell).toHaveBeenLastCalledWith({ playlistUri: PLAYLIST, playlistEntryId: "", trackUri: "spotify:track:a" });
    undoRemoval();
    expect(shown(playlist("a", "b", "a"))).toEqual(["a", "b", "a"]);
    vi.advanceTimersByTime(60_000);
    expect(remove).not.toHaveBeenCalled();
    expect(tell).toHaveBeenLastCalledWith(null);
  });

  it("sends the last one when the next song goes", async () => {
    removeLater({ playlistUri: PLAYLIST, track: song("a"), everyCopy: true });
    removeLater({ playlistUri: PLAYLIST, track: song("b"), everyCopy: true });
    expect(remove).toHaveBeenCalledExactlyOnceWith(PLAYLIST, "", "spotify:track:a");
    expect(shown(playlist("a", "b", "c"))).toEqual(["c"]);
    await vi.advanceTimersByTimeAsync(0);
    expect(tell).toHaveBeenLastCalledWith(expect.objectContaining({ trackUri: "spotify:track:b" }));
  });

  it("stays hidden until Spotify answered, then leaves the saved list", async () => {
    let done = () => undefined as void;
    remove.mockReturnValue(new Promise((resolve) => { done = resolve; }));
    removeLater({ playlistUri: PLAYLIST, track: song("a"), everyCopy: true });
    const sent = commitRemoval();
    expect(shown(playlist("a", "b"))).toEqual(["b"]);
    done();
    await sent;
    expect(queryClient.getQueryData<PlaylistDetails>(KEY)?.tracks.map((track) => track.title)).toEqual(["b"]);
    expect(useRemovals.getState().sending).toEqual([]);
  });

  it("lets adding wait for a removal already on its way", async () => {
    let done = () => undefined as void;
    remove.mockReturnValue(new Promise((resolve) => { done = resolve; }));
    removeLater({ playlistUri: PLAYLIST, track: song("a"), everyCopy: true });
    void commitRemoval();
    let ready = false;
    const add = commitRemoval(PLAYLIST).then(() => { ready = true; });
    await vi.advanceTimersByTimeAsync(0);
    expect(ready).toBe(false);
    done();
    await add;
    expect(ready).toBe(true);
  });

  it("shows the song again when Spotify refuses", async () => {
    remove.mockRejectedValue({ message: "Nein" });
    removeLater({ playlistUri: PLAYLIST, track: song("a"), everyCopy: true });
    await commitRemoval("spotify:playlist:other");
    expect(remove).not.toHaveBeenCalled();
    await commitRemoval(PLAYLIST);
    expect(shown(playlist("a", "b"))).toEqual(["a", "b"]);
    expect(useFlash.getState().flash).toMatchObject({ tone: "error", text: "Nein" });
  });
});
