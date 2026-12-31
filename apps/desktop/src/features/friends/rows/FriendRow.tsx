import { AudioLines, ChevronDown, EyeOff, GripVertical, MessageCircle, Pin, PinOff } from "lucide-react";
import { useId, useState, type AnimationEvent, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { AlbumArt } from "../../../components/AlbumArt";
import { SoftCover } from "../../../components/SoftCover";
import { t } from "../../../i18n";
import { accentColor, profileLook } from "../appearance";
import { ProfileName } from "../profile/ProfileName";
import { Fold } from "../Fold";
import type { FriendEntry, FriendsControls, SocialProfile } from "../friendsTypes";
import { ListenAlongButton } from "../listen-along/ListenAlongButton";
import { alongRelation } from "../listen-along/listenAlong";
import { activityOf, presenceStatus } from "../profile/friendStatus";
import { ProfileBanner } from "../ProfileBanner";
import { RoleAvatar, RoleBadges } from "../RoleBadge";
import { mainRole } from "../roles";
import { useFriends } from "../useFriends";
import { FriendDetail } from "./FriendDetail";
import type { FriendGroup, FriendSection } from "./friendGroups";
import { LiveProgress } from "./LiveProgress";
import { useShownFriend } from "./ownPresence";
import { trackArtists, trackTitle } from "./NowCard";

// umsortiert startet der browser animationen neu
const settle = (event: AnimationEvent<HTMLElement>) => { if (event.target === event.currentTarget) event.currentTarget.removeAttribute("data-enter"); };

export function FriendRow({ friend: given, me, group, section, index, open, compact, controls, offline, error, dragging, sortable, onToggle, onManage, onPin, onProfile }: {
  friend: FriendEntry;
  me: SocialProfile;
  group: FriendGroup;
  section: FriendSection;
  index: number;
  open: boolean;
  compact: boolean;
  controls: FriendsControls;
  offline: boolean;
  error: string | undefined;
  dragging: boolean;
  sortable: boolean;
  onToggle: () => void;
  onManage: () => void;
  onPin: () => void;
  onProfile: () => void;
}) {
  const along = alongRelation(useFriends().data, given.profile.id);
  const friend = useShownFriend(given, offline);
  const { profile, presence } = friend;
  const look = profileLook(profile);
  const [hovered, setHovered] = useState(false);
  const panel = useId();
  const small = compact && !open;
  const track = offline ? null : presence.track;
  const last = offline ? undefined : friend.recent?.[0]?.track;
  const pinned = section === "pinned";
  const lively = open || hovered;
  const bio = group !== "offline" && profile.bio
    ? <>{profile.style?.emoji && <span className="profile-emoji">{profile.style.emoji}</span>}{profile.bio}</> : null;

  const tint = look.banner ? undefined : (track ?? last)?.coverUri;

  return <article className="friend-row" data-enter="" onAnimationEnd={settle} data-flip={profile.id} data-group={group} data-section={section} data-open={open || undefined} data-compact={small || undefined}
    data-dragging={dragging ? "" : undefined}
    data-role={mainRole(profile.roles)} data-accent={look.accent}
    style={{ "--n": Math.min(index, 14), ...accentColor(look.color) } as CSSProperties}
    onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
    {look.banner ? <ProfileBanner profile={profile} className="friend-row-banner" effects={open || (hovered && Boolean(look.bannerMedia))} />
      : <span className="friend-row-banner" data-tint="" aria-hidden="true">{tint && <SoftCover key={tint} image={tint} />}</span>}
    <div className="friend-row-head">
      <button type="button" className="friend-row-toggle" aria-expanded={open} aria-controls={panel} onClick={onToggle}>
        <span className="friend-who">
          <span className="friends-avatar-presence" data-activity={activityOf(friend, offline)}>
            <RoleAvatar name={profile.displayName} uri={profile.avatarUri} roles={profile.roles} size={small ? "sm" : "md"}
              frame={look.frame} accent={look.accent} color={look.color} motion={look.avatarMedia} animate={lively} /><i />
          </span>
          <span className="friend-who-copy">
            <span className="friend-who-name">
              <ProfileName as="strong" look={look} name={profile.displayName} />
              {!small && <RoleBadges roles={profile.roles} badges={profile.badges} quests={profile.achievements} shown={profile.style?.shownBadges} {...(open ? {} : { limit: 2 })} />}
              {friend.listeningHidden && <EyeOff size={13} aria-label={t("friends.listeningHidden")} />}
            </span>
            {along
              ? <small data-along=""><AudioLines size={12} aria-hidden="true" />{t(along === "listener" ? "listenAlong.cardListener" : "listenAlong.cardFollowing")}</small>
              : <small>{bio ?? presenceStatus(friend, offline)}</small>}
          </span>
        </span>
        {track ? <span className="friend-mid">
          <span className="friend-mid-art" key={track.uri} data-enter="" onAnimationEnd={settle} data-playing={presence.isPlaying || undefined}>
            <AlbumArt title="" image={track.coverUri} size="small" />
            {presence.isPlaying && <span className="friends-now-playing" aria-hidden="true"><i /><i /><i /></span>}
          </span>
          <span className="friend-mid-copy">
            <b>{trackTitle(track)}</b>
            <small>{presence.isPlaying ? trackArtists(track) : t("friends.paused")}</small>
            <LiveProgress presence={presence} />
          </span>
        </span> : last ? <span className="friend-mid" data-idle="">
          <span className="friend-mid-art"><AlbumArt title="" image={last.coverUri} size="tiny" /></span>
          <small>{t("friendProfile.recent")}: {trackTitle(last)} · {trackArtists(last)}</small>
        </span> : <span className="friend-mid" />}
      </button>
      <span className="friend-end">
        {sortable && <GripVertical className="friend-grip" size={16} aria-hidden="true" />}
        <button type="button" className="icon-button friend-pin" aria-pressed={pinned} title={t(pinned ? "friendsPage.unpin" : "friendsPage.pin")}
          aria-label={t(pinned ? "friendsPage.unpin" : "friendsPage.pin")} onClick={onPin}>
          {pinned ? <PinOff size={16} aria-hidden="true" /> : <Pin size={16} aria-hidden="true" />}
        </button>
        <ListenAlongButton friend={friend} controls={controls} disabled={offline} />
        <Link className="icon-button" to={`/messages/${profile.id}`} title={t("chat.messageName", { name: profile.displayName })}
          aria-label={t("chat.messageName", { name: profile.displayName })}><MessageCircle size={17} aria-hidden="true" /></Link>
        <ChevronDown className="friend-chevron" size={18} aria-hidden="true" />
      </span>
    </div>
    <Fold open={open} id={panel}>
      <FriendDetail friend={friend} me={me} controls={controls} offline={offline} error={error} pinned={pinned} onPin={onPin} onManage={onManage} onProfile={onProfile} />
    </Fold>
  </article>;
}
