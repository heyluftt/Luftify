import { t } from "../../../i18n";
import { effectLabel, frameLabel, nameEffectLabel } from "../appearance";
import type { Reward } from "./achievements";

export const rewardText = ({ kind, key }: Reward) => kind === "frame" ? t("achievements.frame", { name: t(frameLabel(key)) })
  : kind === "effect" ? t("achievements.effect", { name: t(effectLabel(key)) }) : t("achievements.nameEffect", { name: t(nameEffectLabel(key)) });
