import { appLanguage } from "../../i18n";
import { barLevels } from "./page/barLevels";
import { recapHours } from "./recapChartData";
import type { ListeningRecap, RecapPeriod } from "./recapTypes";

const DAY_MS = 86_400_000;
const MAX_MARKS = 366;

export interface RingMark {
  /** 0 … 1 of the strongest mark. */
  level: number;
  group: number;
  label?: string;
}

export function recapRing(recap: ListeningRecap, period: RecapPeriod): RingMark[] {
  const days = Math.max(1, Math.round((period.toMs - period.fromMs) / DAY_MS));
  if (days < 28) {
    const hours = recapHours(recap.overview.hourlyActivity ?? []);
    const max = Math.max(1, ...hours);
    return hours.map((value, hour) => ({ level: value / max, group: 0, ...(hour % 6 ? {} : { label: String(hour) }) }));
  }
  const levels = barLevels(recap.overview.dailyActivity, period.fromMs, period.toMs, MAX_MARKS);
  const step = (period.toMs - period.fromMs) / levels.length;
  const byMonth = days > 62;
  const label = new Intl.DateTimeFormat(appLanguage(), byMonth ? { month: "narrow" } : { day: "numeric" });
  const dates = levels.map((_, index) => new Date(period.fromMs + (index + 0.5) * step));
  const groups = dates.map((date, index) => byMonth ? date.getFullYear() * 12 + date.getMonth() : Math.floor(index / 7));
  return levels.map((level, index) => {
    const group = groups[index]!;
    const first = groups.indexOf(group);
    const size = groups.lastIndexOf(group) - first + 1;
    // ein angerissener monat hat keinen platz für den buchstaben
    const labelled = byMonth ? index === first + Math.floor(size / 2) && size * step > 9 * DAY_MS : index === first;
    return { level, group, ...(labelled ? { label: label.format(dates[index]) } : {}) };
  });
}
