import { create } from "zustand";
import { logClientError } from "../../services/clientLog";

const REASONS = ["key", "load", "unavailable", "network", "noOutput"] as const;
export type PlayFailReason = (typeof REASONS)[number] | "command";

export const usePlayFailure = create<{ reason: PlayFailReason | undefined; atMs: number }>(() => ({ reason: undefined, atMs: 0 }));

export function clearPlayFailure(): void {
  if (usePlayFailure.getState().reason) usePlayFailure.setState({ reason: undefined });
}

// play-failed knows better
export function showRejectedPlay(code: string): void {
  if (usePlayFailure.getState().reason) return;
  usePlayFailure.setState({ reason: code === "ENGINE_DISCONNECTED" ? "network" : "command", atMs: Date.now() });
}

export function showPlayFailed(payload: unknown): void {
  if (typeof payload !== "object" || payload === null || !("reason" in payload)) return;
  const reason = REASONS.find((known) => known === payload.reason) ?? "load";
  const uri = "trackUri" in payload && typeof payload.trackUri === "string" ? payload.trackUri : "";
  usePlayFailure.setState({ reason, atMs: 0 });
  logClientError("playback", `${reason} ${uri}`.trim());
}

export function commandErrorCode(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error && typeof error.code === "string" ? error.code : "";
}

export function logRejectedPlay(control: string, error: unknown): void {
  const message = typeof error === "string" ? error
    : typeof error === "object" && error !== null && "message" in error ? String(error.message) : "";
  logClientError("playback", [control, commandErrorCode(error), message.slice(0, 160)].filter(Boolean).join(" "));
}
