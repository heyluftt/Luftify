import { listen, type EventCallback } from "@tauri-apps/api/event";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LIBRESPOT_STATUS_QUERY_KEY } from "../src/features/playback/usePlaybackEngine";
import { StartupSync } from "../src/features/spotify/StartupSync";
import { desktopApi } from "../src/services/desktopApi";
import type { LibrespotStatus } from "../src/types/tauri";

vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn() }));

const status = (phase: string) => ({ phase }) as LibrespotStatus;

function Status() {
  useQuery({ queryKey: LIBRESPOT_STATUS_QUERY_KEY, queryFn: desktopApi.librespotStatus });
  return null;
}

it("does not let a late answer undo the ready status", async () => {
  const handlers = new Map<string, EventCallback<unknown>>();
  vi.mocked(listen).mockImplementation(async (name, handler) => {
    handlers.set(name, handler as EventCallback<unknown>);
    return () => undefined;
  });
  vi.spyOn(desktopApi, "startupStatus").mockReturnValue(new Promise(() => undefined));
  const answers: Array<(value: LibrespotStatus) => void> = [];
  vi.spyOn(desktopApi, "librespotStatus").mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><StartupSync /><Status /></QueryClientProvider>);
  await act(async () => undefined);
  const early = answers.length;
  act(() => handlers.get("librespot://status")!({ event: "librespot://status", id: 1, payload: status("ready") }));
  await waitFor(() => expect(answers.length).toBeGreaterThan(early));
  await act(async () => {
    answers.slice(0, early).forEach((answer) => answer(status("connecting")));
    answers.slice(early).forEach((answer) => answer(status("ready")));
  });
  await act(async () => undefined);
  expect(client.getQueryData<LibrespotStatus>(LIBRESPOT_STATUS_QUERY_KEY)?.phase).toBe("ready");
});
