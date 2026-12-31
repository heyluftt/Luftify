import { memo } from "react";
import { t } from "../../../i18n";
import { PROFILE_EFFECTS, PROFILE_FRAMES, accentColor, effectLabel, frameLabel, shownFrame } from "../appearance";
import { EFFECT_REWARDS, FRAME_REWARDS, achievementName } from "../achievements/achievements";
import type { ProfileStyle, SocialProfile } from "../friendsTypes";
import { ProfileBanner } from "../ProfileBanner";
import { RoleAvatar } from "../RoleBadge";
import { LookChoice, navigateChoices } from "./LookChoice";

interface PickerProps {
  profile: SocialProfile;
  /** The look being edited, so every tile shows the user's own colours. */
  style: ProfileStyle;
  disabled: boolean;
  onPick: (value: string) => void;
}

/** Each effect running live, all on the same plain background. */
export const EffectPicker = memo(function EffectPicker({ profile, style, disabled, onPick }: PickerProps) {
  return <div className="look-tiles" role="radiogroup" aria-label={t("appearance.effect")} onKeyDown={navigateChoices}>
    {PROFILE_EFFECTS.map((effect) => {
      const needs = EFFECT_REWARDS[effect];
      const worn = (style.effect ?? "") === effect;
      const locked = Boolean(needs) && !profile.achievements?.includes(needs!) && !worn;
      return <LookChoice key={effect || "none"} disabled={disabled} locked={locked}
        selected={worn} label={t(effectLabel(effect))} onPick={() => onPick(effect)} hint={locked ? t("achievements.lockedFrame", { name: t(achievementName(needs!)) }) : undefined}>
        <span className="look-tile-stage" data-accent={style.accent} style={accentColor(style.color)}>
          <ProfileBanner profile={{ style: { ...style, banner: "mono", bannerMedia: null, effect }, favorite: profile.favorite ?? null }} className="look-tile-banner" />
        </span>
      </LookChoice>;
    })}
  </div>;
});

/** Each frame around the user's own picture; the reward frame stays locked until earned. */
export const FramePicker = memo(function FramePicker({ profile, style, disabled, onPick }: PickerProps) {
  const worn = shownFrame(style.frame ?? "");
  return <div className="look-tiles" data-kind="frame" role="radiogroup" aria-label={t("appearance.frame")} onKeyDown={navigateChoices}>
    {PROFILE_FRAMES.map((frame) => {
      const needs = FRAME_REWARDS[frame];
      const locked = Boolean(needs) && !profile.achievements?.includes(needs!) && worn !== frame;
      return <LookChoice key={frame || "role"} disabled={disabled} locked={locked}
        selected={worn === frame} label={t(frameLabel(frame))} onPick={() => onPick(frame)} hint={locked ? t("achievements.lockedFrame", { name: t(achievementName(needs!)) }) : undefined}>
        <span className="look-tile-stage" data-accent={style.accent} style={accentColor(style.color)}>
          <RoleAvatar name={profile.displayName} uri={profile.avatarUri} roles={profile.roles} size="md" frame={frame || undefined} accent={style.accent} color={style.color ?? undefined} />
        </span>
      </LookChoice>;
    })}
  </div>;
});
