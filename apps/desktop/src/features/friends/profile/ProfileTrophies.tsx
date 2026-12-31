import { useMemo, useState, type PointerEvent } from "react";
import { t } from "../../../i18n";
import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";
import { traySheet } from "../../fx/pins/pinArt";
import { pinTray, TRAY_COLUMNS, trayScene } from "../../fx/pins/pinTray";
import { ACHIEVEMENTS, achievementDone, achievementName, isAchievement, type AchievementId } from "../achievements/achievements";
import { pinsOf } from "../achievements/families";
import { Pin } from "../achievements/Pin";

const pinSize = (count: number) => count <= 4 ? .8 : count <= 6 ? .5 : count <= 7 ? .42 : .35;

export function ProfileTrophies({ achievements, ready = true }: { achievements: string[] | undefined; ready?: boolean }) {
  const key = pinsOf(achievements).join();
  const [shown, setShown] = useState<AchievementId | null>(null);
  const pins = useMemo(() => key.split(",").filter(isAchievement), [key]);
  const tray = useMemo(() => pinTray(pins, pinSize(pins.length)), [pins]);
  const scene = useMemo(() => trayScene(tray), [tray]);
  if (!pins.length) return null;
  const point = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const unit = 2 / box.height;
    const x = (event.clientX - box.left - box.width / 2) * unit;
    const y = -(event.clientY - box.top - box.height / 2) * unit;
    const at = tray.pins.findIndex((pin) => Math.hypot(pin.x - x, pin.y - y) < tray.radius);
    setShown(at < 0 ? null : pins[at]!);
  };
  return <div className="profile-trophies" data-many={pins.length > 4 || undefined}>
    <small><b>{t(shown ? achievementName(shown) : "achievements.tab")}</b><span>{shown ? t(achievementDone(shown)) : `${achievements?.filter(isAchievement).length ?? 0} / ${ACHIEVEMENTS.length}`}</span></small>
    {fxAvailable()
      ? <div className="profile-tray" onPointerMove={point} onPointerLeave={() => setShown(null)}>{ready && <FxCanvas scene={scene} pointer texture={() => traySheet(pins)} params={() => [tray.radius, pins.length, Math.ceil(pins.length / TRAY_COLUMNS), 0]} />}</div>
      : <div className="profile-tray" data-plain="">{pins.map((id) => <span key={id} onPointerEnter={() => setShown(id)} onPointerLeave={() => setShown(null)}><Pin id={id} size="lg" /></span>)}</div>}
    <ul className="sr-only">{pins.map((id) => <li key={id}>{t(achievementName(id))}: {t(achievementDone(id))}</li>)}</ul>
  </div>;
}
