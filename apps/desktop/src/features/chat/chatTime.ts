import { appLanguage, t } from "../../i18n";

const DAY = 86_400_000;

export function dayStart(at: number): number {
  const date = new Date(at);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export const clock = (at: number) => new Date(at).toLocaleTimeString(appLanguage(), { hour: "2-digit", minute: "2-digit" });

export const fullTime = (at: number) =>
  new Date(at).toLocaleString(appLanguage(), { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function dayLabel(at: number, now = Date.now()): string {
  const days = Math.round((dayStart(now) - dayStart(at)) / DAY);
  if (days === 0) return t("chat.today");
  if (days === 1) return t("chat.yesterday");
  return new Date(at).toLocaleDateString(appLanguage(), {
    weekday: days < 7 ? "long" : undefined, day: "numeric", month: "long",
    year: new Date(at).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric",
  });
}

export function listTime(at: number, now = Date.now()): string {
  const days = Math.round((dayStart(now) - dayStart(at)) / DAY);
  if (days === 0) return clock(at);
  if (days === 1) return t("chat.yesterday");
  if (days < 7) return new Date(at).toLocaleDateString(appLanguage(), { weekday: "short" });
  return new Date(at).toLocaleDateString(appLanguage(), { day: "2-digit", month: "2-digit", year: "2-digit" });
}
