import { useState } from "react";
import { appLanguage, t } from "../../../i18n";
import { formatListeningTime } from "../../analytics/analyticsFormatting";
import type { AdminOverview } from "./adminApi";
import { dayBars, reach } from "./adminDays";

const dayName = new Intl.DateTimeFormat(appLanguage(), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export function LuftPulse({ admin }: { admin: AdminOverview }) {
  const now = Date.now();
  const [picked, setPicked] = useState<string | null>(null);
  const counts = reach(admin, now);
  const bars = dayBars(admin.days, now);
  const known = bars.filter((bar) => bar.known);
  const top = Math.max(1, ...bars.map((bar) => bar.active));
  const shown = bars.find((bar) => bar.known && bar.day === picked);
  const heard = bars.slice(-7).reduce((sum, bar) => sum + bar.listenMs, 0);

  return <div className="luft-pulse">
    <dl className="luft-figures">
      <div data-live={counts.online > 0 || undefined}><dt>{t("luftAdmin.online")}</dt><dd>{counts.online}</dd>
        <small>{counts.listening === 1 ? t("luftAdmin.pulse.listeningOne") : counts.listening ? t("luftAdmin.pulse.listening", { n: counts.listening }) : t("luftAdmin.pulse.quiet")}</small></div>
      <div><dt>{t("luftAdmin.pulse.today")}</dt><dd>{counts.today}</dd><small>{t("luftAdmin.pulse.week", { n: counts.week })}</small></div>
      <div><dt>{t("roles.stats.profiles")}</dt><dd>{counts.profiles}</dd>
        {(counts.joined > 0 || admin.days) && <small>{counts.joined ? t("luftAdmin.pulse.joined", { n: counts.joined }) : t("luftAdmin.pulse.noneJoined")}</small>}</div>
    </dl>
    {admin.days && <figure className="luft-days" onPointerLeave={() => setPicked(null)}>
      <figcaption>
        <strong>{shown ? dayName.format(shown.atMs) : t("luftAdmin.days.title")}</strong>
        <span>{shown ? t("luftAdmin.days.day", { active: shown.active, peak: shown.peakOnline, time: formatListeningTime(shown.listenMs) })
          : known.length < 2 ? t("luftAdmin.days.fresh") : t("luftAdmin.days.week", { time: formatListeningTime(heard) })}</span>
      </figcaption>
      <ol>{bars.map((bar) => <li key={bar.day} data-known={bar.known || undefined} data-picked={bar.day === picked || undefined} onPointerEnter={() => setPicked(bar.day)}
        aria-label={bar.known ? `${dayName.format(bar.atMs)}: ${t("luftAdmin.days.day", { active: bar.active, peak: bar.peakOnline, time: formatListeningTime(bar.listenMs) })}` : undefined} aria-hidden={!bar.known}>
        <i style={{ height: `${bar.active / top * 100}%` }} />
      </li>)}</ol>
      <div className="luft-days-axis" aria-hidden="true"><span>{dayName.format(bars[0]!.atMs)}</span><span>{t("luftAdmin.days.today")}</span></div>
    </figure>}
  </div>;
}
