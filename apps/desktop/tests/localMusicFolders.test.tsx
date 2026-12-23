import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LocalMusicPage } from "../src/pages/LocalMusicPage";
import { t } from "../src/i18n";
import { type LocalLibrary, useLocalPlayback } from "../src/features/local-music/localMusic";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("../src/features/listen-together/roomTransport", () => ({
  useRoomTransport: () => ({ inRoom: false }),
  currentRoomTransport: () => ({ inRoom: false }),
}));

afterEach(() => {
  cleanup();
  useLocalPlayback.getState().stop();
  invoke.mockReset();
});

it("adds and removes music folders without confusing songs with the same relative path", async () => {
  const track = { relativePath: "same.mp3", name: "same", folder: "", format: "mp3" };
  const first = "C:/Music";
  const second = "D:/Songs";
  let library: LocalLibrary = {
    folders: [{ path: first, readable: true }],
    tracks: [{ ...track, root: first }],
  };
  invoke.mockImplementation(async (command, args) => {
    if (command === "list_local_music") return library;
    if (command === "add_local_music_folders") {
      library = {
        folders: [...library.folders, { path: second, readable: true }],
        tracks: [...library.tracks, { ...track, root: second }],
      };
      return true;
    }
    if (command === "remove_local_music_folder") {
      library = {
        folders: library.folders.filter((folder) => folder.path !== args.folder),
        tracks: library.tracks.filter((track) => track.root !== args.folder),
      };
      return true;
    }
    throw new Error(command);
  });

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><LocalMusicPage /></QueryClientProvider>);
  await screen.findByText(first);
  fireEvent.click(screen.getByRole("button", { name: t("localMusic.addFolders") }));
  await screen.findByText(second);
  expect(screen.getAllByText("same")).toHaveLength(2);
  expect(screen.getByText("Music")).toBeInTheDocument();
  expect(screen.getByText("Songs")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: t("localMusic.removeFolder", { path: first }) }));
  await waitFor(() => expect(screen.queryByText(first)).not.toBeInTheDocument());
  expect(screen.getAllByText("same")).toHaveLength(1);
  expect(invoke).toHaveBeenCalledWith("remove_local_music_folder", { folder: first });
});
