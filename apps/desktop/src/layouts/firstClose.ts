import type { QueryClient } from "@tanstack/react-query";
import { desktopApi } from "../services/desktopApi";
import type { Settings } from "../types/tauri";

const KEY = "luft.close-ask";

const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (value: string | undefined) => {
  try {
    if (value === undefined) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, value);
  } catch { /* no question then */ }
};

export const firstCloseOpen = () => read() !== null;
export const firstCloseAnswered = () => write(undefined);

// first X asks, own choices stay
export async function armFirstClose(client: QueryClient): Promise<void> {
  const state = read();
  if (state === null) return;
  const settings = await desktopApi.settings();
  if (settings.closeBehavior !== (state === "pending" ? "minimizeToTray" : "ask")) write(undefined);
  else if (state === "pending") await ask(client, settings);
}

async function ask(client: QueryClient, settings: Settings) {
  const next = { ...settings, closeBehavior: "ask" as const };
  await desktopApi.saveSettings(next);
  write("armed");
  client.setQueryData(["settings"], next);
}
