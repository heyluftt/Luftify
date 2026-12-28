import type { ArtistRelease } from "@luft/protocol-types";
import { appLanguage, t } from "../../i18n";

export type ReleaseFilter = "all" | "albums" | "singles" | "unheard";
export interface ReleaseGroup { title: string; releases: ArtistRelease[] }

const DAY_MS = 86_400_000;

export function matchesFilter(release: ArtistRelease, filter: ReleaseFilter, unheard: ReadonlySet<string>): boolean {
  if (filter === "albums") return release.releaseType === "album" || release.releaseType === "compilation";
  if (filter === "singles") return release.releaseType === "single" || release.releaseType === "ep";
  return filter === "all" || isUnheard(release, unheard);
}

export const isUnheard = (release: ArtistRelease, unheard: ReadonlySet<string>) => unheard.has(release.artists?.[0]?.uri ?? "");

export const releaseArtists = (release: ArtistRelease) => (release.artists ?? []).map(({ name }) => name).join(", ");

export function releaseKind(release: ArtistRelease): string {
  const kind = release.releaseType;
  return kind === "unknown" ? "" : t(`releases.${kind}`);
}

export function releaseGroups(releases: readonly ArtistRelease[], now = new Date()): ReleaseGroup[] {
  const groups = new Map<string, ArtistRelease[]>();
  for (const release of [...releases].sort((a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""))) {
    const title = groupTitle(release.releaseDate, now);
    groups.set(title, [...groups.get(title) ?? [], release]);
  }
  return [...groups].map(([title, entries]) => ({ title, releases: entries }));
}

function groupTitle(date: string | undefined, now: Date): string {
  const released = new Date(`${date ?? ""}T12:00:00`);
  if (Number.isNaN(released.getTime())) return t("releases.title");
  const days = (now.getTime() - released.getTime()) / DAY_MS;
  if (days < 7) return t("releases.thisWeek");
  if (days < 14) return t("releases.lastWeek");
  return released.toLocaleDateString(appLanguage(), {
    month: "long", ...(released.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}
