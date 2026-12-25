import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { t } from "../../../i18n";
import { ACHIEVEMENTS, achievementHint, achievementName } from "../achievements/achievements";
import { MAX_SHOWN_BADGES, ownedBadges, shownBadges } from "../badgeInventory";
import { useBadgeCatalog } from "../customBadges";
import type { AchievementState, SocialProfile } from "../friendsTypes";
import { OwnedBadgeView, QuestBadge, ownedLabel } from "../RoleBadge";

/**
 * Everything the profile owns is its inventory; up to six are shown, in the
 * chosen order. `null` keeps the old behaviour of showing everything.
 */
export function BadgeInventory({ profile, shown, progress, disabled, onChange }: {
  profile: Pick<SocialProfile, "roles" | "badges" | "achievements">;
  shown: string[] | null;
  progress: AchievementState[] | undefined;
  disabled: boolean;
  onChange: (shown: string[] | null) => void;
}) {
  const owned = ownedBadges(profile, useBadgeCatalog());
  const visible = shownBadges(owned, shown ?? owned.filter((badge) => badge.kind !== "quest").map((badge) => badge.key)).slice(0, MAX_SHOWN_BADGES);
  const keys = visible.map((badge) => badge.key);
  const full = keys.length >= MAX_SHOWN_BADGES;
  const open = ACHIEVEMENTS.filter((id) => !profile.achievements?.includes(id));
  const swap = (index: number, step: number) => {
    const next = [...keys];
    [next[index], next[index + step]] = [next[index + step]!, next[index]!];
    onChange(next);
  };

  return <div className="badge-inventory">
    <section>
      <h4>{t("friendsPage.onProfile")}<small>{t("badgeInventory.count", { n: keys.length, max: MAX_SHOWN_BADGES })}</small>
        {shown && <button type="button" className="text-button" disabled={disabled} onClick={() => onChange(null)}>{t("badgeInventory.reset")}</button>}</h4>
      <ol className="badge-slots">
        {Array.from({ length: MAX_SHOWN_BADGES }, (_, index) => {
          const badge = visible[index];
          if (!badge) return <li key={index} data-empty=""><small>{t("friendsPage.slotEmpty")}</small></li>;
          const name = ownedLabel(badge);
          return <li key={badge.key}>
            <OwnedBadgeView owned={badge} size="md" />
            <span className="badge-slot-tools">
              <button type="button" disabled={disabled || index === 0} title={t("badgeInventory.forward", { name })} aria-label={t("badgeInventory.forward", { name })}
                onClick={() => swap(index, -1)}><ChevronLeft size={14} aria-hidden="true" /></button>
              <button type="button" disabled={disabled} title={t("badgeInventory.hide", { name })} aria-label={t("badgeInventory.hide", { name })}
                onClick={() => onChange(keys.filter((key) => key !== badge.key))}><X size={14} aria-hidden="true" /></button>
              <button type="button" disabled={disabled || index === visible.length - 1} title={t("friendsPage.badgeBack", { name })} aria-label={t("friendsPage.badgeBack", { name })}
                onClick={() => swap(index, 1)}><ChevronRight size={14} aria-hidden="true" /></button>
            </span>
          </li>;
        })}
      </ol>
    </section>
    <section>
      <h4>{t("friendsPage.collection")}</h4>
      {owned.length ? <ul className="badge-collection">
        {owned.map((badge) => {
          const on = keys.includes(badge.key);
          const name = ownedLabel(badge);
          const label = on ? t("badgeInventory.hide", { name }) : full ? t("badgeInventory.full", { max: MAX_SHOWN_BADGES }) : t("badgeInventory.show", { name });
          return <li key={badge.key}><button type="button" aria-pressed={on} disabled={disabled || (!on && full)} title={label} aria-label={label}
            onClick={() => onChange(on ? keys.filter((key) => key !== badge.key) : [...keys, badge.key])}>
            <OwnedBadgeView owned={badge} size="md" />{on && <Check size={12} strokeWidth={3} aria-hidden="true" />}
          </button></li>;
        })}
      </ul> : <p className="badge-inventory-empty">{t("badgeInventory.empty")}</p>}
    </section>
    {open.length > 0 && <section>
      <h4>{t("friendsPage.toEarn")}</h4>
      <ul className="badge-collection" data-locked="">
        {open.map((id) => {
          const state = progress?.find((entry) => entry.id === id);
          return <li key={id} title={`${t(achievementName(id))} · ${t(achievementHint(id))}`}>
            <QuestBadge quest={id} size="md" />{state && state.goal > 1 && <small>{state.progress}/{state.goal}</small>}
          </li>;
        })}
      </ul>
    </section>}
    <small className="badge-inventory-hint">{t("friendsPage.badgeHint")}</small>
  </div>;
}
