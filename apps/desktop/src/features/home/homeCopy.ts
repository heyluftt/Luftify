import { t } from "../../i18n";
import { LIKED_COLLECTION_URI } from "../library/libraryPresentation";
import type { LibraryPhase } from "../library/libraryState";

export function greetingForHour(hour: number): string {
  if (hour < 11) return t("home.morning");
  if (hour < 17) return t("home.afternoon");
  return t("home.evening");
}

export function homeGreeting(hour: number, name: string): string {
  const greeting = greetingForHour(hour);
  return name ? t("home.greetingName", { greeting: greeting.replace(/\.$/, ""), name }) : greeting;
}

export function homeConnectionLabel(phase: LibraryPhase): string {
  if (phase === "offline-cache") return t("home.offline");
  if (phase === "needs-login") return t("home.needsLogin");
  if (phase === "error") return t("home.limited");
  return t("home.connecting");
}

export function homeEntityPath(uri: string): string {
  if (uri === LIKED_COLLECTION_URI) return "/liked";
  const encoded = encodeURIComponent(uri);
  if (uri.includes(":album:")) return `/album/${encoded}`;
  if (uri.includes(":artist:")) return `/artist/${encoded}`;
  return `/playlist/${encoded}`;
}
