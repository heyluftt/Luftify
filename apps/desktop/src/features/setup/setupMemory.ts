import { canonicalPlaylistUri } from "../entities/playlistSnapshot";

const flagKey = (account: string) => `luftify.library-setup.v1.${account}`;
const openKey = (account: string) => `luftify.library-setup.open.v1.${account}`;
const RUNNING = "running";

export type SetupMark = "none" | "running" | "done";

export function readSetupMark(account: string): SetupMark {
  try {
    const value = window.localStorage.getItem(flagKey(account));
    return value === null ? "none" : value === RUNNING ? "running" : "done";
  } catch { return "done"; }
}

export function markSetupRunning(account: string) { write(flagKey(account), RUNNING); }
export function markSetupDone(account: string) { write(flagKey(account), String(Date.now())); }

export function readOpenPlaylists(account: string): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(openKey(account)) ?? "[]");
    return Array.isArray(value) ? value.filter((uri): uri is string => typeof uri === "string") : [];
  } catch { return []; }
}

export function writeOpenPlaylists(account: string, uris: string[]) {
  write(openKey(account), JSON.stringify(uris.map(canonicalPlaylistUri)));
}

export function closeOpenPlaylist(account: string, uri: string) {
  const open = readOpenPlaylists(account);
  const left = open.filter((entry) => entry !== canonicalPlaylistUri(uri));
  if (left.length < open.length) writeOpenPlaylists(account, left);
}

function write(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* the next start asks again */ }
}
