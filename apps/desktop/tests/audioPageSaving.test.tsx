import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { DEFAULT_AUDIO_CONTROL_SETTINGS, setRuntimeAudioControlSettings } from "../src/features/audio-control/audioControl";
import { AudioControlPage } from "../src/pages/AudioControlPage";
import { desktopApi } from "../src/services/desktopApi";
import type { Settings } from "../src/types/tauri";

let stored: Settings;
let client: QueryClient;

function renderPage() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><AudioControlPage /></MemoryRouter></QueryClientProvider>);
}

const wheel = () => screen.findByRole("checkbox", { name: /Mausrad ändert Lautstärke/ });

describe("Audio page saving", () => {
  beforeEach(() => {
    stored = { theme: "dark", audioControl: DEFAULT_AUDIO_CONTROL_SETTINGS } as Settings;
    vi.spyOn(desktopApi, "settings").mockImplementation(async () => structuredClone(stored));
    vi.spyOn(desktopApi, "saveSettings").mockImplementation(async (next) => { stored = structuredClone(next); });
    vi.spyOn(desktopApi, "saveDspSettings").mockImplementation(async (dsp) => {
      stored = { ...stored, audioControl: { ...stored.audioControl, dsp } };
    });
    vi.spyOn(desktopApi, "previewDspSettings").mockResolvedValue(undefined as never);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    setRuntimeAudioControlSettings(DEFAULT_AUDIO_CONTROL_SETTINGS);
  });

  it("saves an option by itself and keeps what changed elsewhere meanwhile", async () => {
    renderPage();
    const toggle = await wheel();
    await waitFor(() => expect(toggle).toBeChecked());
    stored = { ...stored, theme: "glass" };
    fireEvent.click(toggle);

    await waitFor(() => expect(stored.audioControl.wheelEnabled).toBe(false));
    expect(stored.theme).toBe("glass");
    expect(toggle).not.toBeChecked();
  });

  it("keeps an unsaved option when the settings reload", async () => {
    renderPage();
    const toggle = await wheel();
    await waitFor(() => expect(toggle).toBeChecked());
    fireEvent.click(toggle);
    await act(() => client.invalidateQueries({ queryKey: ["settings"] }));
    expect(toggle).not.toBeChecked();
    await waitFor(() => expect(stored.audioControl.wheelEnabled).toBe(false));
  });

  it("saves what is still open when the page is left", async () => {
    const page = renderPage();
    const toggle = await wheel();
    await waitFor(() => expect(toggle).toBeChecked());
    fireEvent.click(toggle);
    page.unmount();
    await waitFor(() => expect(stored.audioControl.wheelEnabled).toBe(false));
  });

  it("keeps the change and says so when saving fails", async () => {
    vi.mocked(desktopApi.saveSettings).mockRejectedValueOnce(new Error("busy"));
    renderPage();
    const toggle = await wheel();
    await waitFor(() => expect(toggle).toBeChecked());
    fireEvent.click(toggle);
    expect(await screen.findByText("Speichern fehlgeschlagen")).toBeVisible();
    expect(toggle).not.toBeChecked();
  });
});
