import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MediaItem } from "@luft/protocol-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TrackList } from "../src/components/TrackList";

const track = (id: string, playable = true) => ({
  uri: `spotify:track:${id}`, source: "spotify", itemType: "track", title: `Song ${id}`,
  creators: [{ name: "Artist", uri: "spotify:artist:a" }], albumName: `Album ${id}`, durationMs: 100_000, explicit: false, playable,
}) as MediaItem;

function setup() {
  const onPlay = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>
    <TrackList tracks={[track("one"), track("two", false)]} onPlay={onPlay} />
  </MemoryRouter></QueryClientProvider>);
  return { onPlay, user: userEvent.setup() };
}

describe("double click on a song row", () => {
  afterEach(cleanup);

  it("starts the song once, from the row and from its play button", async () => {
    const { onPlay, user } = setup();
    await user.dblClick(screen.getByText("Album one"));
    expect(onPlay.mock.calls).toEqual([["spotify:track:one", 0]]);
    await user.dblClick(screen.getAllByRole("button", { name: /Song one/ })[0]!);
    expect(onPlay).toHaveBeenCalledTimes(2);
  });

  it("leaves artists, row buttons and unavailable songs alone", async () => {
    const { onPlay, user } = setup();
    await user.dblClick(screen.getAllByText("Artist")[0]!);
    await user.dblClick(screen.getByText("Album two"));
    expect(onPlay).not.toHaveBeenCalled();
  });
});
