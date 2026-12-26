import type { CSSProperties } from "react";
import { appLanguage, t, type MessageKey } from "../../../i18n";
import { ACHIEVEMENTS, ACHIEVEMENT_GROUPS, ACHIEVEMENT_INFO, achievementHint, achievementName, rewardOf, type Reward } from "../achievements/achievements";
import { MedalCoin } from "../achievements/MedalCoin";
import { RewardPreview } from "../achievements/RewardPreview";
import { effectLabel, frameLabel, nameEffectLabel } from "../appearance";
import type { SocialSnapshot } from "../friendsTypes";
import { ListeningNumbers } from "../profile/ListeningNumbers";

const dateFormat = () => new Intl.DateTimeFormat(appLanguage() === "en" ? "en-GB" : "de-DE", { day: "numeric", month: "short", year: "numeric" });
const rewardText = ({ kind, key }: Reward) => kind === "frame" ? t("achievements.frame", { name: t(frameLabel(key)) })
  : kind === "effect" ? t("achievements.effect", { name: t(effectLabel(key)) }) : t("achievements.nameEffect", { name: t(nameEffectLabel(key)) });

export function Medals({ snapshot }: { snapshot: SocialSnapshot }) {
  const states = new Map((snapshot.achievementProgress ?? []).map((state) => [state.id, state]));
  const reached = ACHIEVEMENTS.filter((id) => states.get(id)?.unlockedAtMs).length;
  const format = dateFormat();
  const count = new Intl.NumberFormat(appLanguage());
  return <section className="medals" aria-label={t("achievements.title")}>
    <header className="medals-head">
      <p className="medals-count"><strong>{reached}</strong> / {ACHIEVEMENTS.length}<span className="sr-only">{t("achievements.title")}</span></p>
      {snapshot.stats && <ListeningNumbers stats={snapshot.stats} />}
    </header>
    {ACHIEVEMENT_GROUPS.map((group) => <div key={group.key} className="medal-group">
      <h3>{t(`achievements.group.${group.key}` as MessageKey)}<small>{group.ids.filter((id) => states.get(id)?.unlockedAtMs).length}/{group.ids.length}</small></h3>
      <ol>{group.ids.map((id, index) => {
        const state = states.get(id);
        const done = Boolean(state?.unlockedAtMs);
        const goal = state?.goal ?? 1;
        const progress = Math.min(goal, state?.progress ?? 0);
        const reward = rewardOf(id);
        return <li key={id} className="medal" data-done={done || undefined} data-badge-color={ACHIEVEMENT_INFO[id].color}
          style={{ "--n": index, "--share": done ? 1 : progress / goal } as CSSProperties}>
          <MedalCoin id={id} done={done} />
          <span className="medal-copy">
            <strong>{t(achievementName(id))}</strong>
            <small>{done ? format.format(state!.unlockedAtMs!) : t(achievementHint(id))}</small>
            {!done && goal > 1 && <span className="medal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={progress}
              aria-label={t(achievementName(id))}><i /><small>{count.format(progress)} / {count.format(goal)}</small></span>}
            {reward && <small className="medal-reward">{rewardText(reward)}</small>}
          </span>
          {reward && <RewardPreview reward={reward} me={snapshot.me} />}
        </li>;
      })}</ol>
    </div>)}
  </section>;
}
