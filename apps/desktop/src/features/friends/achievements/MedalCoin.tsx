import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";
import { coinAtlas } from "../../fx/coins/coinAtlas";
import { MEDAL, MEDAL_WON } from "../../fx/coins/coinScene";
import { ACHIEVEMENTS, ACHIEVEMENT_INFO, type AchievementId } from "./achievements";

export function MedalCoin({ id, done, won = false }: { id: AchievementId; done: boolean; won?: boolean }) {
  const { icon: Icon, tier } = ACHIEVEMENT_INFO[id];
  if (!fxAvailable()) return <span className="medal-coin" data-plain="" aria-hidden="true"><Icon size={20} strokeWidth={2} /></span>;
  return <FxCanvas className="medal-coin" scene={won ? MEDAL_WON : MEDAL} pointer texture={coinAtlas} params={() => [ACHIEVEMENTS.indexOf(id), done ? tier : 0, 0, 0]} />;
}
