import type { CSSProperties } from "react";
import { appLanguage, t } from "../../../i18n";
import { warmHero } from "../../fx/pins/pinArt";
import { achievementDone, achievementHint, achievementName, type AchievementId } from "./achievements";
import type { Stage } from "./familyState";
import { Pin } from "./Pin";

const tipOf = (stage: Stage) => {
  const text = t(stage.done ? achievementDone(stage.id) : achievementHint(stage.id));
  const date = stage.at ? ` · ${new Date(stage.at).toLocaleDateString(appLanguage() === "en" ? "en-GB" : "de-DE", { dateStyle: "medium" })}` : "";
  return `${t(achievementName(stage.id))} · ${text}${date}`;
};

export function StageRail({ stages, shown, onPick }: { stages: readonly Stage[]; shown: AchievementId; onPick: (id: AchievementId) => void }) {
  const next = stages.find((stage) => !stage.done);
  const count = new Intl.NumberFormat(appLanguage());
  const goals = stages.map((stage) => stage.goal ?? 1);
  const climbs = goals.every((goal, index) => !index || goal > goals[index - 1]!);
  return <ol className="pin-rail">
    {stages.map((stage) => <li key={stage.id} data-state={stage.done ? "done" : stage === next ? "next" : "open"} style={{ "--share": stage === next || stage.done ? stage.share : 0 } as CSSProperties}>
      <button type="button" aria-pressed={stage.id === shown} aria-label={tipOf(stage)} title={tipOf(stage)}
        onPointerEnter={() => { if (stage.done) warmHero(stage.id); }} onClick={() => onPick(stage.id)}>
        <Pin id={stage.id} size="md" locked={!stage.done} />
        {climbs && <small>{count.format(stage.goal ?? 1)}</small>}
      </button>
    </li>)}
  </ol>;
}
