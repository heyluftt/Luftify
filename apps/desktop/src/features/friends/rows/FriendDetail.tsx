import { Check, Copy, Eye, EyeOff, Headphones, MessageCircle, ShieldBan, UserRound, UserRoundMinus, Wind, Pin, PinOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { t } from "../../../i18n";
import { profileLook } from "../appearance";
import type { FriendEntry, FriendsControls, SocialProfile } from "../friendsTypes";
import { friendsSince } from "../profile/friendsTime";
import { ProfileMenu, type ProfileMenuItem } from "../profile/ProfileMenu";
import { ProfileSong } from "../ProfileSong";
import { managesRoles } from "../roles";
import { NowCard } from "./NowCard";
import { RecentStrip } from "./RecentTracks";

export function FriendDetail({ friend, me, controls, offline, error, pinned, onPin, onManage, onProfile }: {
  friend: FriendEntry;
  me: SocialProfile;
  controls: FriendsControls;
  offline: boolean;
  error: string | undefined;
  pinned: boolean;
  onPin: () => void;
  onManage: () => void;
  onProfile: () => void;
}) {
  const [confirm, setConfirm] = useState<"removeFriend" | "block" | null>(null);
  const [invited, setInvited] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied && !invited) return;
    const timer = window.setTimeout(() => { setCopied(false); setInvited(false); }, copied ? 1800 : 4000);
    return () => window.clearTimeout(timer);
  }, [copied, invited]);
  const navigate = useNavigate();
  const { profile } = friend;
  const look = profileLook(profile);
  const busy = offline || controls.pending;
  const current = offline ? null : friend.presence.track;
  const recent = offline ? [] : friend.recent ?? [];
  const earlier = (current ? recent.filter((entry, index) => index > 0 || entry.track.uri !== current.uri) : recent.slice(1)).slice(0, 6);
  const quiet = !current && !recent.length;
  const side = Boolean(profile.favorite) || earlier.length > 0;

  const menu: ProfileMenuItem[] = [
    { icon: pinned ? PinOff : Pin, label: t(pinned ? "friendsPage.unpin" : "friendsPage.pin"), onSelect: onPin },
    { key: "code", keepOpen: true, icon: copied ? Check : Copy, label: t(copied ? "friends.copied" : "friends.copyCode"), onSelect: () => {
      void navigator.clipboard.writeText(profile.friendCode).then(() => setCopied(true), () => setCopied(false));
    } },
    ...(managesRoles(me) ? [{ icon: Wind, label: t("badges.manageFor", { name: profile.displayName }), onSelect: onManage }] : []),
    { icon: friend.listeningHidden ? Eye : EyeOff, label: t(friend.listeningHidden ? "friends.listeningShare" : "friends.listeningHide", { name: profile.displayName }), disabled: busy,
      onSelect: () => controls.send({ type: "action", action: { type: "setListeningHidden", profileId: profile.id, hidden: !friend.listeningHidden } }) },
    { icon: UserRoundMinus, label: t("friends.remove"), disabled: busy, onSelect: () => setConfirm("removeFriend") },
    { icon: ShieldBan, label: t("friends.block"), danger: true, disabled: busy, onSelect: () => setConfirm("block") },
  ];

  return <div className="friend-detail" data-enter="" onAnimationEnd={(event) => {
    if ((event.target as HTMLElement).classList.contains("friend-detail-foot")) event.currentTarget.removeAttribute("data-enter");
  }}>
    {(!quiet || side) && <div className="friend-detail-cols" data-single={quiet || !side || undefined}>
      {!quiet && <NowCard friend={friend} controls={controls} offline={offline} />}
      {side && <div className="friend-detail-side">
        {profile.favorite && <ProfileSong track={profile.favorite} accent={look.accent} color={look.color} />}
        <RecentStrip title={t(current ? "friendProfile.recent" : "friendsPage.before")} entries={earlier} />
      </div>}
    </div>}
    {error && <p className="friends-inline-error" role="alert">{error}</p>}
    {confirm && <div className="friends-confirm" role="group" aria-label={t("friends.confirmAction")}>
      <p>{t(confirm === "block" ? "friends.blockConfirm" : "friends.removeConfirm", { name: profile.displayName })}</p>
      <div><button type="button" className="secondary-button" disabled={busy} onClick={() => setConfirm(null)}>{t("friends.cancel")}</button>
        <button type="button" className="secondary-button danger" disabled={busy}
          onClick={() => controls.send({ type: "action", action: { type: confirm, profileId: profile.id } })}>
          {t(confirm === "block" ? "friends.block" : "friends.remove")}
        </button></div>
    </div>}
    <footer className="friend-detail-foot">
      <button type="button" className="secondary-button" onClick={onProfile}><UserRound size={16} aria-hidden="true" />{t("friendsPage.profile")}</button>
      <button type="button" className="secondary-button" onClick={() => navigate(`/messages/${profile.id}`)}>
        <MessageCircle size={16} aria-hidden="true" />{t("chat.message")}
      </button>
      <button type="button" className="secondary-button" disabled={busy} title={t("friends.inviteHint")}
        onClick={() => controls.send({ type: "invite", profileId: profile.id }, () => setInvited(true))}>
        {invited ? <Check size={16} aria-hidden="true" /> : <Headphones size={16} aria-hidden="true" />}
        {t(invited ? "friendProfile.invited" : "friendsPage.inviteRoom")}
      </button>
      <ProfileMenu items={menu} />
      <small className="friend-detail-meta">
        {quiet && !offline && <span>{t("friendsPage.nothingShared")}</span>}
        {friend.listeningHidden && <span><EyeOff size={13} aria-hidden="true" />{t("friends.listeningHidden")}</span>}
        {friend.sinceMs ? <span>{t("friendProfile.since", { date: friendsSince(friend.sinceMs) })}</span> : null}
        <code>{profile.friendCode}</code>
      </small>
    </footer>
  </div>;
}
