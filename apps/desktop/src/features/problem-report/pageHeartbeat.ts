import { invoke, isTauri } from "@tauri-apps/api/core";

const EVERY_MS = 10_000;

export function startPageHeartbeat(): void {
  if (!isTauri()) return;
  const beat = () => void invoke("page_alive").catch(() => undefined);
  beat();
  window.setInterval(beat, EVERY_MS);
}
