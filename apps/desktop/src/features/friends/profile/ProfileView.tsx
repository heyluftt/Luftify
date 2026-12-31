import { Check, Headphones, MessageCircle, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { SoftCover } from "../../../components/SoftCover";
import { useExit } from "../../../components/ui/usePresence";
import { t } from "../../../i18n";
import { motionLevel } from "../../motion/motionLevel";
import { useShownFriend } from "../rows/ownPresence";
import { accentColor, profileLook } from "../appearance";
import type { FriendEntry, FriendsControls } from "../friendsTypes";
import { ProfileBanner } from "../ProfileBanner";
import { ProfileSong } from "../ProfileSong";
import { RoleAvatar, RoleBadges } from "../RoleBadge";
import { mainRole } from "../roles";
import { NowCard } from "../rows/NowCard";
import { RecentTracks } from "../rows/RecentTracks";
import { activityOf, presenceStatus } from "./friendStatus";
import { friendsSince } from "./friendsTime";
import { ListeningNumbers } from "./ListeningNumbers";
import { ProfileName } from "./ProfileName";
import { ProfileTrophies } from "./ProfileTrophies";
import { useModalDialog } from "./useModalDialog";

const RECENT_SHOWN = 8;

export function ProfileView({ entry: given, own, sharing = false, gone = false, controls, error, offline, onClose }: {
  entry: FriendEntry;
  own: boolean;
  // eigenes profil: hörstatus geteilt?
  sharing?: boolean;
  gone?: boolean;
  controls: FriendsControls;
  error: string | undefined;
  offline: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLElement>(null);
  const title = useId();
  const navigate = useNavigate();
  const [invited, setInvited] = useState(false);
  const { open, exit, close } = useExit(onClose);
  useEffect(() => { if (gone) close(); }, [gone]);
  // teures erst, wenn das fenster steht
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), motionLevel() === "off" ? 0 : 360);
    return () => window.clearTimeout(timer);
  }, []);
  useModalDialog(dialog, close, open);
  const entry = useShownFriend(given, offline, own && sharing);
  useEffect(() => {
    if (!invited) return;
    const timer = window.setTimeout(() => setInvited(false), 4000);
    return () => window.clearTimeout(timer);
  }, [invited]);
  const { profile } = entry;
  const look = profileLook(profile);
  const current = offline ? null : entry.presence.track;
  const recent = offline ? [] : entry.recent ?? [];
  const earlier = current ? recent.filter((item, index) => index > 0 || item.track.uri !== current.uri) : recent.slice(1);
  const tint = look.banner ? undefined : (current ?? recent[0]?.track)?.coverUri;
  const busy = offline || controls.pending;
  const trophies = Boolean(profile.style?.showTrophies && profile.achievements?.length);

  return createPortal(<div {...exit} className="friend-profile-layer"
    onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
    <section ref={dialog} className="profile-view" role="dialog" aria-modal="true" aria-labelledby={title} tabIndex={-1}
      data-role={mainRole(profile.roles)} data-accent={look.accent} style={accentColor(look.color)}>
      <div className="profile-view-scroll">
        <div className="profile-view-top">
          {look.banner ? <ProfileBanner profile={profile} className="profile-view-banner" />
            : <span className="profile-view-banner" data-tint="" aria-hidden="true">{tint && <SoftCover key={tint} image={tint} />}</span>}
        </div>
        <header className="profile-view-id">
          <span className="friends-avatar-presence" data-activity={own ? undefined : activityOf(entry, offline)}>
            <RoleAvatar name={profile.displayName} uri={profile.avatarUri} roles={profile.roles} size="xl" frame={look.frame} accent={look.accent}
              color={look.color} motion={look.avatarMedia} animate />{!own && <i />}
          </span>
          <div className="profile-view-copy">
            <h2 id={title} title={profile.displayName}><ProfileName look={look} name={profile.displayName} /></h2>
            <RoleBadges roles={profile.roles} badges={profile.badges} quests={profile.achievements} shown={profile.style?.shownBadges} size="md" />
            {profile.bio && <p>{look.emoji && <span className="profile-emoji">{look.emoji}</span>}{profile.bio}</p>}
            <small>
              <span>{own ? t("friendsPage.ownProfile") : presenceStatus(entry, offline)}</span>
              {entry.sinceMs ? <span>{t("friendProfile.since", { date: friendsSince(entry.sinceMs) })}</span> : null}
              <code>{profile.friendCode}</code>
            </small>
          </div>
          {!own && <div className="profile-view-actions">
            <button type="button" className="primary-button" onClick={() => { onClose(); navigate(`/messages/${profile.id}`); }}>
              <MessageCircle size={16} aria-hidden="true" />{t("chat.message")}
            </button>
            <button type="button" className="secondary-button" disabled={busy} title={t("friends.inviteHint")}
              onClick={() => controls.send({ type: "invite", profileId: profile.id }, () => setInvited(true))}>
              {invited ? <Check size={16} aria-hidden="true" /> : <Headphones size={16} aria-hidden="true" />}
              {t(invited ? "friendProfile.invited" : "friendsPage.inviteRoom")}
            </button>
          </div>}
          {error && <p className="friends-inline-error" role="alert">{error}</p>}
          {entry.stats && <ListeningNumbers stats={entry.stats} />}
        </header>
        <div className="profile-view-body" data-trophies={trophies || undefined}>
          <NowCard friend={entry} controls={controls} offline={offline} own={own} />
          {profile.favorite && <ProfileSong track={profile.favorite} accent={look.accent} color={look.color} />}
          {trophies && <ProfileTrophies achievements={profile.achievements} ready={settled} />}
          <RecentTracks title={t("friendProfile.recent")} entries={earlier.slice(0, RECENT_SHOWN)} />
        </div>
      </div>
      <button type="button" className="icon-button profile-view-close" onClick={close} title={t("friendProfile.close")} aria-label={t("friendProfile.close")}>
        <X size={18} aria-hidden="true" />
      </button>
    </section>
  </div>, document.body);
}
