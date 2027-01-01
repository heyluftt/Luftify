import type { MediaItem } from "@luft/protocol-types";
import { t } from "../../i18n";

export function hasPlaceholderTitle(track: MediaItem): boolean {
  const title = track.title.trim();
  const uriTail = track.uri.split(":").at(-1) ?? "";
  return title.length === 0
    || title.startsWith("Titel wird geladen")
    || title === "Unbekannter Titel"
    || title === track.uri
    || title === uriTail
    || looksLikeSpotifyId(title);
}

// Base62 IDs mix digits and both cases; a 22-letter single-word title
// ("Weltuntergangsstimmung") must still count as a real track.
function looksLikeSpotifyId(value: string): boolean {
  return value.length === 22
    && /^[a-zA-Z0-9]+$/.test(value)
    && /\d/.test(value)
    && /[a-z]/.test(value)
    && /[A-Z]/.test(value);
}

const isLocalFile = (track: MediaItem) => track.uri.startsWith("spotify:local:");

// unplayable songs with a title stay out, they may come back
export function isDeadTrack(track: MediaItem): boolean {
  return isLocalFile(track) || (track.playable === false && hasPlaceholderTitle(track));
}

export const withoutDeadTracks = (tracks: MediaItem[]) => tracks.filter((track) => !isDeadTrack(track));

const label = (track: MediaItem) => t(isLocalFile(track) ? "libraryUi.localFile" : "libraryUi.gone");

export function trackTitle(track: MediaItem): string {
  return isDeadTrack(track) && hasPlaceholderTitle(track) ? label(track) : track.title;
}

// second line, empty if the title already says it
export function deadTrackNote(track: MediaItem): string {
  if (hasPlaceholderTitle(track)) return "";
  return [track.creators.map((creator) => creator.name).join(", "), label(track)].filter(Boolean).join(" · ");
}
