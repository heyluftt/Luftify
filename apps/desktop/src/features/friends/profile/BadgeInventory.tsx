import { Check } from "lucide-react";
import { memo, useEffect, useState, type CSSProperties } from "react";
import { appLanguage, t } from "../../../i18n";
import { achievementHint, achievementName } from "../achievements/achievements";
import { familyName } from "../achievements/families";
import { familyStates } from "../achievements/familyState";
import { Pin } from "../achievements/Pin";
import { MAX_SHOWN_BADGES, ownedBadges, shownBadges } from "../badgeInventory";
import { useBadgeCatalog } from "../customBadges";
import type { AchievementState, SocialProfile } from "../friendsTypes";
import { OwnedBadgeView, ownedLabel } from "../RoleBadge";
import { BadgeRow, BadgeShelf } from "./BadgeShelf";

// shown null: rollen und Luft-abzeichen, ohne erfolge
export const BadgeInventory = memo(function BadgeInventory({ profile, shown, progress, disabled, onChange }: {
  profile: SocialProfile;
  shown: string[] | null;
  progress: AchievementState[] | undefined;
  disabled: boolean;
  onChange: (shown: string[] | null) => void;
}) {
  const [refused, setRefused] = useState(0);
  const owned = ownedBadges(profile, useBadgeCatalog());
  const visible = shownBadges(owned, shown ?? owned.filter((badge) => badge.kind !== "quest").map((badge) => badge.key)).slice(0, MAX_SHOWN_BADGES);
  const keys = visible.map((badge) => badge.key);
  const pills = owned.filter((badge) => badge.kind !== "quest");
  const count = new Intl.NumberFormat(appLanguage());
  useEffect(() => { if (keys.length < MAX_SHOWN_BADGES) setRefused(0); }, [keys.length]);
  const toggle = (key: string) => {
    if (keys.includes(key)) onChange(keys.filter((one) => one !== key));
    else if (keys.length >= MAX_SHOWN_BADGES) setRefused(refused + 1);
    else onChange([...keys, key]);
  };
  const toggleOf = (key: string, name: string) => {
    const on = keys.includes(key);
    return { type: "button" as const, disabled, "aria-pressed": on, "aria-label": name, title: t(on ? "badgeInventory.hide" : "badgeInventory.show", { name }), onClick: () => toggle(key) };
  };

  return <div className="badge-inventory">
    <div className="badge-top">
      <section className="badge-shelf">
        <header>
          <h3>{t("friendsPage.onProfile")}</h3>
          <p role="status" data-refused={refused ? "" : undefined}><span key={refused}>{t(refused ? "badgeInventory.full" : "badgeInventory.count", { n: keys.length, max: MAX_SHOWN_BADGES })}</span></p>
          {shown && <button type="button" className="text-button" disabled={disabled} onClick={() => onChange(null)}>{t("badgeInventory.reset")}</button>}
        </header>
        <BadgeShelf badges={visible} disabled={disabled} onOrder={onChange} />
      </section>
      <section className="badge-list">
        <header><h3>{t("badgeInventory.inList")}</h3></header>
        <BadgeRow profile={profile} shown={keys} />
      </section>
    </div>
    {pills.length > 0 && <ul className="badge-pills" aria-label={t("badgeInventory.tab")}>
      {pills.map((badge) => <li key={badge.key}><button {...toggleOf(badge.key, ownedLabel(badge))}>
        <OwnedBadgeView owned={badge} size="lg" /><i className="badge-check" aria-hidden="true"><Check size={11} strokeWidth={3.5} /></i>
      </button></li>)}
    </ul>}
    <ul className="badge-pins" aria-label={t("achievements.title")}>
      {familyStates(profile.achievements, progress).map(({ key, best, next }) => {
        if (best) {
          const name = t(achievementName(best.id));
          return <li key={key}><button className="badge-pin" {...toggleOf(`quest:${best.id}`, name)}>
            <Pin id={best.id} size="lg" /><span>{name}</span><i className="badge-check" aria-hidden="true"><Check size={11} strokeWidth={3.5} /></i>
          </button></li>;
        }
        const first = next!;
        const hint = t(achievementHint(first.id));
        return <li key={key}><div className="badge-pin" data-locked="" title={first.goal ? `${hint} ${count.format(first.progress)} / ${count.format(first.goal)}` : hint}>
          <Pin id={first.id} size="lg" locked /><span>{t(familyName(key))}</span>
          {first.goal && <i className="pin-line" style={{ "--share": first.share } as CSSProperties} />}
          <span className="sr-only">{hint}</span>
        </div></li>;
      })}
    </ul>
  </div>;
});
