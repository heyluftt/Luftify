import { useState, type CSSProperties } from "react";
import { appLanguage, t } from "../../../i18n";
import type { SocialProfile } from "../friendsTypes";
import { achievementDone, achievementHint, achievementName, rewardOf } from "./achievements";
import { Crossfade } from "./Crossfade";
import type { FamilyState, Stage } from "./familyState";
import { Pin } from "./Pin";
import { RewardStage } from "./RewardPreview";
import { rewardText } from "./rewardText";
import { StageRail } from "./StageRail";

const dateText = (at: number) => new Intl.DateTimeFormat(appLanguage() === "en" ? "en-GB" : "de-DE", { day: "numeric", month: "long", year: "numeric" }).format(at);

function Progress({ stage }: { stage: Stage }) {
  if (stage.done || !stage.goal) return null;
  const count = new Intl.NumberFormat(appLanguage());
  return <span className="pin-progress" role="progressbar" aria-valuemin={0} aria-valuemax={stage.goal} aria-valuenow={stage.progress} aria-label={t(achievementName(stage.id))}>
    <i className="pin-line" style={{ "--share": stage.share } as CSSProperties} /><small>{count.format(stage.progress)} / {count.format(stage.goal)}</small>
  </span>;
}

// erst die angeklickte, dann die nächste, zuletzt die letzte
function aimOf({ stages, next }: FamilyState, shown: Stage, chosen: boolean): Stage | undefined {
  if (rewardOf(shown.id) && (chosen || !shown.done)) return shown;
  if (!next) return stages.filter((stage) => rewardOf(stage.id)).at(-1);
  return shown.done ? next : stages.find((stage) => !stage.done && rewardOf(stage.id));
}

export function PinDetail({ family, me }: { family: FamilyState; me: SocialProfile }) {
  const [picked, setPicked] = useState<{ family: string; stage: Stage["id"] } | null>(null);
  const chosen = picked?.family === family.key ? family.stages.find((stage) => stage.id === picked.stage) : undefined;
  const shown = chosen ?? family.best ?? family.stages[0]!;
  const aim = aimOf(family, shown, Boolean(chosen));
  const reward = aim && rewardOf(aim.id);

  return <div className="pin-detail" id="pin-detail" role="tabpanel" aria-labelledby={`pin-${family.key}`}>
    <Crossfade id={`${shown.id}${shown.done}`} className="pin-hero">
      <Pin id={shown.id} size="xl" locked={!shown.done} />
      <div className="pin-hero-copy">
        <h3>{t(achievementName(shown.id))}</h3>
        <p>{t(shown.done ? achievementDone(shown.id) : achievementHint(shown.id))}</p>
        {shown.at ? <time dateTime={new Date(shown.at).toISOString()}>{dateText(shown.at)}</time> : null}
        <Progress stage={shown} />
      </div>
    </Crossfade>
    {family.stages.length > 1 && <Crossfade id={family.key} className="pin-rail-wrap">
      <StageRail stages={family.stages} shown={shown.id} onPick={(stage) => setPicked({ family: family.key, stage })} />
    </Crossfade>}
    <Crossfade id={aim ? `${aim.id}${aim === shown}` : "none"} className="pin-aim">
      {aim && <>
        {reward && <RewardStage reward={reward} me={me} />}
        <div className="pin-aim-copy">
          <strong>{reward ? rewardText(reward) : t(achievementName(aim.id))}</strong>
          {aim.done ? <small>{t("achievements.earned")}</small> : aim !== shown && <><small>{t(achievementHint(aim.id))}</small><Progress stage={aim} /></>}
        </div>
      </>}
    </Crossfade>
  </div>;
}
