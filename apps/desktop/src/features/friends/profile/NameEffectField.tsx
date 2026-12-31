import { memo } from "react";
import { t } from "../../../i18n";
import { NAME_EFFECT_REWARDS, achievementName } from "../achievements/achievements";
import { PROFILE_NAME_EFFECTS, accentColor, nameEffectLabel, profileLook } from "../appearance";
import type { ProfileStyle, SocialProfile } from "../friendsTypes";
import { LookChoice, navigateChoices } from "./LookChoice";
import { ProfileName } from "./ProfileName";

export const NameEffectField = memo(function NameEffectField({ profile, style, disabled, onPick }: {
  profile: SocialProfile;
  style: ProfileStyle;
  disabled: boolean;
  onPick: (effect: string) => void;
}) {
  const worn = style.nameEffect ?? "";
  return <div className="look-tiles" data-kind="name" role="radiogroup" aria-label={t("profileLook.effect")} onKeyDown={navigateChoices}>
    {PROFILE_NAME_EFFECTS.map((effect) => {
      const needs = NAME_EFFECT_REWARDS[effect];
      const locked = Boolean(needs) && !profile.achievements?.includes(needs!) && worn !== effect;
      return <LookChoice key={effect || "none"} disabled={disabled} locked={locked} selected={worn === effect} label={t(nameEffectLabel(effect))}
        onPick={() => onPick(effect)} hint={locked ? t("achievements.lockedFrame", { name: t(achievementName(needs!)) }) : undefined}>
        <span className="look-tile-stage" data-accent={style.accent} style={accentColor(style.color)}>
          <ProfileName look={profileLook({ style: { ...style, nameEffect: effect }, favorite: null })} name={profile.displayName} />
        </span>
      </LookChoice>;
    })}
  </div>;
});
