import { useMemo, useState, type PointerEvent } from "react";
import { t } from "../../../i18n";
import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";
import { coinAtlas } from "../../fx/coins/coinAtlas";
import { coinTray, trayScene } from "../../fx/coins/coinTray";
import { ACHIEVEMENTS, ACHIEVEMENT_INFO, achievementName } from "../achievements/achievements";

const coinSize = (count: number) => count <= 6 ? .36 : count <= 12 ? .29 : count <= 20 ? .25 : .22;

export function ProfileTrophies({ achievements }: { achievements: string[] | undefined }) {
  const key = ACHIEVEMENTS.filter((id) => achievements?.includes(id)).join();
  const [name, setName] = useState<string | null>(null);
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
    setName(at < 0 ? null : t(achievementName(reached[at]!)));
  };
  return <div className="profile-trophies">
    <small><b>{name ?? t("achievements.tab")}</b><span>{reached.length} / {ACHIEVEMENTS.length}</span></small>
    {fxAvailable() && <div className="profile-tray" onPointerMove={point} onPointerLeave={() => setName(null)}><FxCanvas scene={scene} pointer texture={coinAtlas} /></div>}
    <ul className="sr-only">{reached.map((id) => <li key={id}>{t(achievementName(id))}</li>)}</ul>
  </div>;
}
