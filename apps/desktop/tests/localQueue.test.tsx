import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { QueuePanel } from "../src/features/queue/QueuePanel";
import { useLocalPlayback, type LocalTrack } from "../src/features/local-music/localMusic";
import { useUiStore } from "../src/stores/uiStore";
import { t } from "../src/i18n";

const queueController = vi.hoisted(() => vi.fn(() => ({
  connected: false, canRead: false, queue: { isPending: true },
})));

vi.mock("../src/features/queue/useQueueController", () => ({ useQueueController: queueController }));

function track(name: string): LocalTrack {
  return { root: "Music", name, relativePath: name + ".mp3", folder: "", format: "mp3" };
}

afterEach(() => {
  cleanup();
  useLocalPlayback.getState().stop();
  useUiStore.setState({ queueOpen: false });
});

it("shows the local playback order without Spotify and plays the chosen next title", () => {
  const tracks = ["First", "Second", "Third", "Fourth"].map(track);
  useLocalPlayback.getState().play(tracks, 1);
  useUiStore.setState({ queueOpen: true });

  render(<QueuePanel />);
  const dialog = within(screen.getByRole("dialog"));
  const queue = () => within(dialog.getByRole("list", { name: t("queue.list") }));
  expect(dialog.getByText("Second")).toBeInTheDocument();
  expect(dialog.queryByText("First")).not.toBeInTheDocument();
  expect(dialog.queryByText(t("queue.feedback.connecting"))).not.toBeInTheDocument();
  expect(queue().getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
    t("queue.playTrack", { title: "Third" }),
    t("queue.playTrack", { title: "Fourth" }),
  ]);
  expect(queueController).toHaveBeenLastCalledWith(false, 2500);

  fireEvent.click(queue().getByRole("button", { name: t("queue.playTrack", { title: "Third" }) }));
  expect(useLocalPlayback.getState().selection?.index).toBe(2);
  expect(dialog.getByText("Third")).toBeInTheDocument();

  act(() => { useLocalPlayback.getState().step(1); });
  expect(dialog.getByText("Fourth")).toBeInTheDocument();
  expect(dialog.getByText(t("queue.feedback.empty"))).toBeInTheDocument();
});
