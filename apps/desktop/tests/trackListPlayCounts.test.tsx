import type { MediaItem } from "@luft/protocol-types";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TrackList } from "../src/components/TrackList";
import { usePlayerStore } from "../src/stores/playerStore";
import type { Settings } from "../src/types/tauri";

afterEach(cleanup);

const TRACK: MediaItem = {
  uri: "spotify:track:in-my-room",
  source: "spotify",
  itemType: "track",
  title: "In My Room",
  creators: [{
    name: "Julia Wolf",
    uri: "spotify:artist:julia-wolf",
  }],
  albumName: "Girls in Purgatory",
  durationMs: 163_000,
  explicit: false,
  playable: true,
};

function renderTrackList(
  tracks: MediaItem[],
  navigationEnabled = true,
  focusRequest?: { trackUri: string; requestId: string },
) {
  const client = new QueryClient();
  client.setQueryData(["settings"], {
    nowPlayingListNavigationEnabled: navigationEnabled,
  } as Settings);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TrackList
          tracks={tracks}
          onPlay={vi.fn()}
          showActions={false}
          focusRequest={focusRequest}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("TrackList play counts", () => {
  it("shows real Spotify counts in German formatting", () => {
    renderTrackList([{ ...TRACK, playCount: 222_793_148 }]);

    expect(screen.getByText("Wiedergaben")).toBeVisible();
    expect(screen.getByText("222.793.148")).toBeVisible();
  });

  it("leaves the column out without a Spotify count", () => {
    renderTrackList([TRACK]);

    expect(screen.queryByText("Wiedergaben")).not.toBeInTheDocument();
  });

  it("optionally highlights the track playing now", () => {
    usePlayerStore.getState().setPlayback({
      currentItem: TRACK,
      isPlaying: true,
      positionMs: 1_000,
      durationMs: TRACK.durationMs ?? 0,
      volume: 0.7,
      isMuted: false,
      shuffleEnabled: false,
      repeatMode: "off",
      isSaved: false,
      updatedAt: new Date().toISOString(),
    });

    const enabled = renderTrackList([TRACK]);
    expect(screen.getByRole("row", { current: true }))
      .toHaveClass("is-current-track");
    const playback = usePlayerStore.getState().playback!;
    act(() => usePlayerStore.getState().setPlayback({
      ...playback,
      currentItem: { ...TRACK, uri: "spotify:track:regional-version" },
    }));
    // The permanent mark also resolves a relink, without a focus request/flash.
    expect(screen.getByRole("row", { current: true }))
      .toHaveClass("is-current-track");
    expect(screen.getByRole("row", { current: true }))
      .not.toHaveClass("is-focus-flash");
    act(() => usePlayerStore.getState().setPlayback({
      ...playback,
      currentItem: {
        ...TRACK,
        uri: "spotify:track:another-song",
        creators: [{ name: "Another artist" }],
      },
    }));
    expect(screen.queryByRole("row", { current: true })).not.toBeInTheDocument();
    act(() => usePlayerStore.getState().setPlayback(playback));
    enabled.unmount();

    renderTrackList([TRACK], false);
    expect(screen.queryByRole("row", { current: true }))
      .not.toBeInTheDocument();
  });

  it("scrolls to the requested track row on a playlist jump", async () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });

    renderTrackList([TRACK], true, {
      trackUri: TRACK.uri,
      requestId: "focus-1",
    });

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledOnce());
    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
  });
});

it("greys out songs that are gone and keeps them from playing", () => {
  renderTrackList([
    { ...TRACK, uri: "spotify:track:gone", title: "Titel wird geladen…", creators: [], playable: false },
    { ...TRACK, uri: "spotify:local:Julia+Wolf::Demo:60", title: "Demo", creators: [{ name: "Julia Wolf" }], playable: false },
  ]);
  const gone = screen.getByText("Nicht mehr verfügbar").closest(".track-row")!;
  const local = screen.getByText("Julia Wolf · Lokale Datei").closest(".track-row")!;
  for (const row of [gone, local]) {
    expect(row.classList.contains("is-unavailable")).toBe(true);
    expect(row.querySelector<HTMLButtonElement>(".row-play")!.disabled).toBe(true);
  }
});
