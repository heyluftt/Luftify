import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import { appLanguage, t } from "../../../i18n";
import { ACHIEVEMENTS, ACHIEVEMENT_INFO, REWARD_FRAME, achievementHint, achievementName, isAchievement } from "../achievements/achievements";
import type { SocialSnapshot } from "../friendsTypes";

const dateFormat = () => new Intl.DateTimeFormat(appLanguage() === "en" ? "en-GB" : "de-DE", { day: "numeric", month: "short", year: "numeric" });

export function Medals({ snapshot }: { snapshot: SocialSnapshot }) {
  const states = new Map((snapshot.achievementProgress ?? []).map((state) => [state.id, state]));
  const reached = ACHIEVEMENTS.filter((id) => states.get(id)?.unlockedAtMs).length;
  const format = dateFormat();
  return <section className="medals" aria-label={t("achievements.title")}>
    <p className="medals-count">{t("achievements.count", { n: reached, max: ACHIEVEMENTS.length })}</p>
    <ol>{ACHIEVEMENTS.filter(isAchievement).map((id, index) => {
      const state = states.get(id);
      const done = Boolean(state?.unlockedAtMs);
      const { icon: Icon, color } = ACHIEVEMENT_INFO[id];
      const goal = state?.goal ?? 1;
      const progress = Math.min(goal, state?.progress ?? 0);
      return <li key={id} className="medal" data-done={done || undefined} data-badge-color={color}
        style={{ "--n": index, "--share": done ? 1 : progress / goal } as CSSProperties}>
        <span className="medal-disc" aria-hidden="true"><Icon size={24} strokeWidth={2} />{done && <Check className="medal-check" size={12} strokeWidth={3} />}</span>
        <strong>{t(achievementName(id))}</strong>
        <small>{t(achievementHint(id))}</small>
        {done
          ? <small className="medal-note">{format.format(state!.unlockedAtMs!)}{id === "collector" && ` · ${t(`appearance.frame.${REWARD_FRAME}`)}`}</small>
          : goal > 1 && <small className="medal-note" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={progress}
            aria-label={t(achievementName(id))}>{progress} / {goal}</small>}
      </li>;
    })}</ol>
  </section>;
}
