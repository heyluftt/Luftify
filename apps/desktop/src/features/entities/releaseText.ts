import type { ArtistRelease, ArtistReleaseType } from "@luft/protocol-types";
import { appLanguage, t, type MessageKey } from "../../i18n";

const TYPE_LABELS: Partial<Record<ArtistReleaseType, MessageKey>> = {
  album: "artist.type.album",
  single: "artist.type.single",
  ep: "artist.type.ep",
  compilation: "artist.type.compilation",
};

export function releaseTypeLabel(type: ArtistReleaseType | undefined): string {
  return t((type && TYPE_LABELS[type]) ?? "artist.type.release");
}

export function releaseYear(release: Pick<ArtistRelease, "year" | "releaseDate">): number | undefined {
  return release.year ?? (Number.parseInt(release.releaseDate ?? "", 10) || undefined);
}

/** "26. August 2026", or only the year when Spotify knows no day. */
export function releaseDateText(release: Pick<ArtistRelease, "year" | "releaseDate">): string {
  const [year = 0, month = 0, day = 0] = (release.releaseDate ?? "").split("-").map(Number);
  if (!year || !month || !day) return String(releaseYear(release) ?? "");
  return new Intl.DateTimeFormat(appLanguage() === "en" ? "en-US" : "de-DE", { dateStyle: "long" })
    .format(new Date(year, month - 1, day));
}

export function newestRelease(...groups: ArtistRelease[][]): ArtistRelease | undefined {
  const key = (release: ArtistRelease) => release.releaseDate ?? String(release.year ?? "");
  return groups.flatMap((group) => group[0] ?? []).sort((a, b) => key(b).localeCompare(key(a)))[0];
}
