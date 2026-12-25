import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import { appLanguage, t, type MessageKey } from "../../../i18n";
import { ACHIEVEMENTS, ACHIEVEMENT_GROUPS, ACHIEVEMENT_INFO, achievementHint, achievementName, rewardFrame, rewardNameEffect } from "../achievements/achievements";
import { frameLabel, nameEffectLabel } from "../appearance";
import type { SocialSnapshot } from "../friendsTypes";
import { ListeningNumbers } from "../profile/ListeningNumbers";

const dateFormat = () => new Intl.DateTimeFormat(appLanguage() === "en" ? "en-GB" : "de-DE", { day: "numeric", month: "short", year: "numeric" });

export function Medals({ snapshot }: { snapshot: SocialSnapshot }) {
  const states = new Map((snapshot.achievementProgress ?? []).map((state) => [state.id, state]));
  const reached = ACHIEVEMENTS.filter((id) => states.get(id)?.unlockedAtMs).length;
  const format = dateFormat();
  let index = 0;
  return <section className="medals" aria-label={t("achievements.title")}>
    <header className="medals-head">
      <p className="medals-count">{t("achievements.count", { n: reached, max: ACHIEVEMENTS.length })}</p>
      {snapshot.stats && <ListeningNumbers stats={snapshot.stats} />}
    </header>
    {ACHIEVEMENT_GROUPS.map((group) => <div key={group.key} className="medal-group">
      <h3>{t(`achievements.group.${group.key}` as MessageKey)}</h3>
      <ol>{group.ids.map((id) => {
        const state = states.get(id);
        const done = Boolean(state?.unlockedAtMs);
        const { icon: Icon, color } = ACHIEVEMENT_INFO[id];
        const goal = state?.goal ?? 1;
        const progress = Math.min(goal, state?.progress ?? 0);
        const frame = rewardFrame(id);
        const effect = rewardNameEffect(id);
        return <li key={id} className="medal" data-done={done || undefined} data-badge-color={color}
          style={{ "--n": index++, "--share": done ? 1 : progress / goal } as CSSProperties}>
          <span className="medal-disc" aria-hidden="true"><Icon size={20} strokeWidth={2} />{done && <Check className="medal-check" size={11} strokeWidth={3.5} />}</span>
          <span className="medal-copy">
            <strong>{t(achievementName(id))}</strong>
            <small>{t(achievementHint(id))}</small>
            {done ? <small className="medal-note">{format.format(state!.unlockedAtMs!)}</small>
              : goal > 1 && <span className="medal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={progress}
                aria-label={t(achievementName(id))}><i /><small>{progress} / {goal}</small></span>}
            {frame && <small className="medal-reward">{t("achievements.frame", { name: t(frameLabel(frame)) })}</small>}
            {effect && <small className="medal-reward">{t("achievements.nameEffect", { name: t(nameEffectLabel(effect)) })}</small>}
          </span>
        </li>;
      })}</ol>
    </div>)}
  </section>;
}
