import { appLanguage, t } from "../../../i18n";
import type { ListeningStats } from "../friendsTypes";

const HOUR = 3_600_000;

export function listenTime(ms: number): string {
  if (ms < HOUR) return t("friendsPage.minutes", { n: Math.floor(ms / 60_000) });
  const hours = ms / HOUR;
  const shown = new Intl.NumberFormat(appLanguage(), { maximumFractionDigits: hours < 10 ? 1 : 0 }).format(hours < 10 ? Math.floor(hours * 10) / 10 : Math.floor(hours));
  return t("friendsPage.hours", { n: shown });
}

export function ListeningNumbers({ stats }: { stats: ListeningStats }) {
  const count = new Intl.NumberFormat(appLanguage());
  return <dl className="listening-numbers">
    <div><dd>{listenTime(stats.listenMs)}</dd><dt>{t("friendsPage.statTime")}</dt></div>
    <div><dd>{count.format(stats.tracks)}</dd><dt>{t("friendsPage.statTracks")}</dt></div>
    <div><dd>{count.format(stats.streak)}</dd><dt>{t("friendsPage.statStreak")}</dt></div>
  </dl>;
}
