import { ProfileAvatar } from "../../listen-together/ProfileAvatar";
import { accentColor, profileLook } from "../appearance";
import { BannerEffect } from "../effects/BannerEffect";
import type { SocialProfile } from "../friendsTypes";
import { AvatarFrameArt } from "../profile/AvatarFrameArt";
import { ProfileName } from "../profile/ProfileName";
import type { Reward } from "./achievements";

export function RewardPreview({ reward, me }: { reward: Reward; me: SocialProfile }) {
  const look = profileLook(me);
  return <span className="medal-prize" data-kind={reward.kind} data-accent={look.accent ?? "sky"} style={accentColor(look.color)} aria-hidden="true">
    {reward.kind === "frame" ? <span className="medal-prize-face"><ProfileAvatar name={me.displayName} uri={me.avatarUri} /><AvatarFrameArt frame={reward.key} large={false} /></span>
      : reward.kind === "effect" ? <BannerEffect effect={reward.key} />
        : <ProfileName look={{ ...look, nameEffect: reward.key as typeof look.nameEffect }} name={[...me.displayName].slice(0, 5).join("")} />}
  </span>;
}
