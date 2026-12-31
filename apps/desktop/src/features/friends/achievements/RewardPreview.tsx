import { ProfileAvatar } from "../../listen-together/ProfileAvatar";
import { DEFAULT_STYLE, accentColor, profileLook } from "../appearance";
import { BannerEffect } from "../effects/BannerEffect";
import type { SocialProfile } from "../friendsTypes";
import { AvatarFrameArt } from "../profile/AvatarFrameArt";
import { ProfileName } from "../profile/ProfileName";
import { ProfileBanner } from "../ProfileBanner";
import { RoleAvatar } from "../RoleBadge";
import type { Reward } from "./achievements";

export function RewardPreview({ reward, me }: { reward: Reward; me: SocialProfile }) {
  const look = profileLook(me);
  return <span className="medal-prize" data-kind={reward.kind} data-accent={look.accent ?? "sky"} style={accentColor(look.color)} aria-hidden="true">
    {reward.kind === "frame" ? <span className="medal-prize-face"><ProfileAvatar name={me.displayName} uri={me.avatarUri} /><AvatarFrameArt frame={reward.key} large={false} tint={look.color ?? look.accent ?? ""} /></span>
      : reward.kind === "effect" ? <BannerEffect effect={reward.key} />
        : <ProfileName look={{ ...look, nameEffect: reward.key as typeof look.nameEffect }} name={[...me.displayName].slice(0, 5).join("")} />}
  </span>;
}

const FIELDS = { frame: "frame", effect: "effect", name: "nameEffect" } as const;

export function RewardStage({ reward, me }: { reward: Reward; me: SocialProfile }) {
  const profile = { ...me, style: { ...(me.style ?? DEFAULT_STYLE), [FIELDS[reward.kind]]: reward.key } };
  const look = profileLook(profile);
  const effect = reward.kind === "effect";
  return <div className="reward-stage" data-kind={reward.kind} data-accent={look.accent ?? "sky"} style={accentColor(look.color)} aria-hidden="true">
    {look.banner ? <ProfileBanner profile={profile} className="reward-stage-back" effects={effect} />
      : effect && <div className="reward-stage-back"><BannerEffect effect={reward.key} /></div>}
    <RoleAvatar name={me.displayName} uri={me.avatarUri} roles={me.roles} size="lg" frame={look.frame} accent={look.accent} color={look.color} />
    <ProfileName look={look} name={me.displayName} as="strong" />
  </div>;
}
