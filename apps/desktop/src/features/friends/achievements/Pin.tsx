import { useSyncExternalStore } from "react";
import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";
import { HERO_SHEET, SHEET, onPinArt, pinPicture, pinSheet } from "../../fx/pins/pinArt";
import { PIN_LIVE, PIN_WON } from "../../fx/pins/pinScene";
import type { AchievementId } from "./achievements";
import { pinLook } from "./families";

export interface PinProps {
  id: AchievementId;
  /** sm 22 px in lists, md 44 px, lg 88 px, xl 168 px. */
  size?: "sm" | "md" | "lg" | "xl";
  /** Not reached yet: an empty mould. */
  locked?: boolean;
  /** Comes in spinning, for the notice. */
  won?: boolean;
  /** Only the picture, also when large. */
  still?: boolean;
}

const PIXELS = { sm: 22, md: 44, lg: 88, xl: 168 } as const;

function PinPicture({ id, size, locked }: { id: AchievementId; size: NonNullable<PinProps["size"]>; locked: boolean }) {
  const picture = useSyncExternalStore(onPinArt, () => pinPicture(id, Math.round(PIXELS[size] * Math.max(1, window.devicePixelRatio || 1)), locked));
  return picture ? <img src={picture} alt="" draggable={false} /> : null;
}

export function Pin({ id, size = "md", locked = false, won = false, still = false }: PinProps) {
  const living = !locked && !still && (won || size === "lg" || size === "xl") && fxAvailable();
  return <span className="pin" data-size={size} data-locked={locked || undefined} aria-hidden="true">
    {living ? <FxCanvas scene={won ? PIN_WON : PIN_LIVE} pointer texture={() => pinSheet(id, size === "xl" ? HERO_SHEET : SHEET)} params={() => [pinLook(id).metal, 0, 0, 0]} />
      : <PinPicture id={id} size={size} locked={locked} />}
  </span>;
}
