import { invoke } from "@tauri-apps/api/core";

export const SPOTIFY_HISTORY_QUERY_KEY = ["spotify-history"] as const;

export interface HistoryImport {
  outcome: "imported" | "cancelled" | "basicOnly" | "noHistory" | "unreadable";
  files: number;
  imported: number;
  alreadyKnown: number;
  overlapping: number;
  ignored: number;
  firstMs: number | null;
  lastMs: number | null;
}

export interface HistoryStatus {
  plays: number;
  firstMs: number | null;
  lastMs: number | null;
}

export const importSpotifyHistory = () => invoke<HistoryImport>("import_spotify_history");
export const spotifyHistoryStatus = () => invoke<HistoryStatus>("get_spotify_history_status");
export const removeSpotifyHistory = () => invoke<number>("remove_spotify_history");
