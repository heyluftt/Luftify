import { X } from "lucide-react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { t } from "../../../i18n";
import { accentColor, profileLook } from "../appearance";
import { MAX_SHOWN_BADGES, type OwnedBadge } from "../badgeInventory";
import type { SocialProfile } from "../friendsTypes";
import { ProfileBanner } from "../ProfileBanner";
import { OwnedBadgeView, RoleAvatar, RoleBadges, ownedLabel } from "../RoleBadge";
import { useFlip } from "../rows/useFlip";
import { ProfileName } from "./ProfileName";
import { useBadgeDrag } from "./useBadgeDrag";

export function BadgeShelf({ badges, disabled, onOrder }: { badges: OwnedBadge[]; disabled: boolean; onOrder: (keys: string[]) => void }) {
  const list = useRef<HTMLUListElement>(null);
  const { shown, dragging, handlers } = useBadgeDrag(list, badges.map((badge) => badge.key), onOrder);
  const order = shown.join();
  useFlip(list, order);
  const [moved, setMoved] = useState("");
  const focus = useRef<string | null>(null);
  // beim umsortieren geht der fokus weg
  useLayoutEffect(() => {
    if (!focus.current) return;
    list.current?.querySelector<HTMLElement>(`[data-flip="${CSS.escape(focus.current)}"] [data-grip]`)?.focus();
    focus.current = null;
  }, [order]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, key: string, name: string) => {
    const at = shown.indexOf(key);
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      focus.current = shown[at + 1] ?? shown[at - 1] ?? null;
      return onOrder(shown.filter((one) => one !== key));
    }
    const to = at + (event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0);
    if (to === at || !shown[to]) return;
    event.preventDefault();
    const next = shown.filter((one) => one !== key);
    next.splice(to, 0, key);
    focus.current = key;
    setMoved(t("badgeInventory.place", { name, n: to + 1, max: next.length }));
    onOrder(next);
  };

  return <>
    <ul ref={list} className="badge-shown" aria-label={t("friendsPage.onProfile")} {...handlers}>
      {shown.map((key) => {
        const badge = badges.find((one) => one.key === key);
        if (!badge) return null;
        const name = ownedLabel(badge);
        return <li key={key} data-flip={key} data-dragging={dragging === key || undefined}>
          <button type="button" data-grip="" disabled={disabled} aria-keyshortcuts="ArrowLeft ArrowRight Delete"
            aria-label={t("badgeInventory.move", { name })} onKeyDown={(event) => onKeyDown(event, key, name)}><OwnedBadgeView owned={badge} size="lg" still /></button>
          <button type="button" className="badge-drop" tabIndex={-1} disabled={disabled} title={t("badgeInventory.hide", { name })} aria-label={t("badgeInventory.hide", { name })}
            onClick={() => onOrder(shown.filter((one) => one !== key))}><X size={11} strokeWidth={3} aria-hidden="true" /></button>
        </li>;
      })}
      {Array.from({ length: MAX_SHOWN_BADGES - shown.length }, (_, index): ReactNode => <li key={index} className="badge-free" aria-hidden="true" />)}
    </ul>
    <span className="sr-only" aria-live="polite">{moved}</span>
  </>;
}

export function BadgeRow({ profile, shown }: { profile: SocialProfile; shown: string[] }) {
  const look = profileLook(profile);
  return <div className="badge-row" data-accent={look.accent ?? "sky"} style={accentColor(look.color)} aria-hidden="true">
    <ProfileBanner profile={profile} className="badge-row-back" effects={false} />
    <RoleAvatar name={profile.displayName} uri={profile.avatarUri} roles={profile.roles} frame={look.frame} accent={look.accent} color={look.color} />
    <ProfileName look={look} name={profile.displayName} as="strong" />
    <RoleBadges roles={profile.roles} badges={profile.badges} quests={profile.achievements} shown={shown} limit={2} />
  </div>;
}
