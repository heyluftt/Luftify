import { Check, Headphones, MessageCircle, X } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AlbumArt } from "../../../components/AlbumArt";
import { t } from "../../../i18n";
import { usePlayerStore } from "../../../stores/playerStore";
import { sharedTrack } from "../../listen-together/roomQueueBatch";
import { accentColor, nameAttrs, profileLook } from "../appearance";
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
import { ProfileTrophies } from "./ProfileTrophies";
import { useModalDialog } from "./useModalDialog";

export function ProfileView({ entry: given, own, sharing = false, controls, offline, onClose }: {
  entry: FriendEntry;
  own: boolean;
  // eigenes profil: hörstatus geteilt?
  sharing?: boolean;
  controls: FriendsControls;
  offline: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLElement>(null);
  const title = useId();
  const navigate = useNavigate();
  const [invited, setInvited] = useState(false);
  useModalDialog(dialog, onClose);
  const playback = usePlayerStore((state) => (own && sharing && !offline ? state.playback : null));
  const mine = playback?.currentItem ? sharedTrack(playback.currentItem) : null;
  const position = playback?.positionMs;
  const playing = Boolean(playback?.isPlaying);
  const entry = useMemo<FriendEntry>(() => !mine ? given
    : { ...given, presence: { online: true, track: mine, isPlaying: playing, positionMs: position ?? null, positionAtMs: Date.now() } },
    [given, mine?.uri, playing, position]);
  const { profile } = entry;
  const look = profileLook(profile);
  const current = offline ? null : entry.presence.track;
  const recent = offline ? [] : entry.recent ?? [];
  const earlier = current ? recent.filter((item, index) => index > 0 || item.track.uri !== current.uri) : recent.slice(1);
  const tint = look.banner ? undefined : (current ?? recent[0]?.track)?.coverUri;
  const busy = offline || controls.pending;

  return createPortal(<div className="friend-profile-layer" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialog} className="profile-view" role="dialog" aria-modal="true" aria-labelledby={title} tabIndex={-1}
      data-role={mainRole(profile.roles)} data-accent={look.accent} style={accentColor(look.color)}>
      <div className="profile-view-top">
        {look.banner ? <ProfileBanner profile={profile} className="profile-view-banner" />
          : <span className="profile-view-banner" data-tint="" aria-hidden="true">{tint && <AlbumArt title="" image={tint} size="small" />}</span>}
        <button type="button" className="icon-button profile-view-close" onClick={onClose} title={t("friendProfile.close")} aria-label={t("friendProfile.close")}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <header className="profile-view-id">
        <span className="friends-avatar-presence" data-activity={own ? undefined : activityOf(entry, offline)}>
          <RoleAvatar name={profile.displayName} uri={profile.avatarUri} roles={profile.roles} size="xl" frame={look.frame} accent={look.accent}
            color={look.color} motion={look.avatarMedia} animate />{!own && <i />}
        </span>
        <div className="profile-view-copy">
          <h2 id={title}><span className="profile-name" {...nameAttrs(look)}>{profile.displayName}</span></h2>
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
      </header>
      <div className="profile-view-body">
        <div className="profile-view-main">
          <NowCard friend={entry} controls={controls} offline={offline} own={own} />
          <RecentTracks title={t("friendProfile.recent")} entries={earlier} />
        </div>
        <aside className="profile-view-side">
          {profile.favorite && <ProfileSong track={profile.favorite} accent={look.accent} color={look.color} />}
          {entry.stats && <ListeningNumbers stats={entry.stats} />}
          {profile.style?.showTrophies && <ProfileTrophies achievements={profile.achievements} />}
        </aside>
      </div>
    </section>
  </div>, document.body);
}
