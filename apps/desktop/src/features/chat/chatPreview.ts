import { t } from "../../i18n";
import { parseSpotifyLink } from "../links/spotifyLink";

export const LINK_KIND = {
  track: "search.kind.track", album: "search.kind.album", artist: "search.kind.artist", playlist: "search.kind.playlist",
} as const;

/** eine zeile für liste und zitat */
export function messagePreview(body: string): string {
  const text = body.replace(/\s+/g, " ").trim();
  const link = parseSpotifyLink(text);
  return link && !text.includes(" ") ? `♪ ${t(LINK_KIND[link.kind])}` : text;
}
