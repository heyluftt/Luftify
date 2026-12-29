import { useMemo, useState, type PointerEvent } from "react";
import { t } from "../../../i18n";
import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";
import { coinAtlas } from "../../fx/coins/coinAtlas";
import { coinTray, trayScene } from "../../fx/coins/coinTray";
import { ACHIEVEMENTS, ACHIEVEMENT_INFO, achievementDone, achievementName, type AchievementId } from "../achievements/achievements";

const coinSize = (count: number) => count <= 6 ? .36 : count <= 12 ? .29 : count <= 20 ? .25 : .22;

export function ProfileTrophies({ achievements }: { achievements: string[] | undefined }) {
  const key = ACHIEVEMENTS.filter((id) => achievements?.includes(id)).join();
  const [shown, setShown] = useState<AchievementId | null>(null);
  const reached = useMemo(() => ACHIEVEMENTS.filter((id) => key.split(",").includes(id)), [key]);
  const tray = useMemo(() => coinTray(reached.map((id) => ({ icon: ACHIEVEMENTS.indexOf(id), tier: ACHIEVEMENT_INFO[id].tier })), coinSize(reached.length)), [reached]);
  const scene = useMemo(() => trayScene(tray), [tray]);
  if (!reached.length) return null;
  const point = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const unit = 2 / box.height;
    const x = (event.clientX - box.left - box.width / 2) * unit;
    const y = -(event.clientY - box.top - box.height / 2) * unit;
    const at = tray.coins.findIndex((coin) => Math.hypot(coin.x - x, coin.y - y) < tray.radius);
    setShown(at < 0 ? null : reached[at]!);
  };
  return <div className="profile-trophies">
    <small><b>{t(shown ? achievementName(shown) : "achievements.tab")}</b><span>{shown ? t(achievementDone(shown)) : `${reached.length} / ${ACHIEVEMENTS.length}`}</span></small>
    {fxAvailable() && <div className="profile-tray" onPointerMove={point} onPointerLeave={() => setShown(null)}><FxCanvas scene={scene} pointer texture={coinAtlas} /></div>}
    <ul className="sr-only">{reached.map((id) => <li key={id}>{t(achievementName(id))}: {t(achievementDone(id))}</li>)}</ul>
  </div>;
}
