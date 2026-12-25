import { Check, ShieldBan, X } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlbumArt } from "../../../components/AlbumArt";
import { t } from "../../../i18n";
import { ProfileAvatar } from "../../listen-together/ProfileAvatar";
import { usePlaybackEngine } from "../../playback/usePlaybackEngine";
import { usePlaylistActions } from "../../playlists/usePlaylistActions";
import type { FriendRequest, FriendsControls, PlaylistShare, FriendInvitation, SocialSnapshot } from "../friendsTypes";

interface ItemProps { controls: FriendsControls; disabled: boolean }

export function RequestItem({ request, controls, disabled }: ItemProps & { request: FriendRequest }) {
  const [block, setBlock] = useState(false);
  const { profile } = request;
  const respond = (accept: boolean) => controls.send({ type: "action", action: { type: "respondRequest", requestId: request.id, accept } });
  return <li className="news-item">
    <ProfileAvatar name={profile.displayName} uri={profile.avatarUri} />
    <span className="news-item-copy"><strong>{profile.displayName}</strong><small>{t("friendsPage.wantsFriend")} · <code>{profile.friendCode}</code></small></span>
    <span className="news-item-actions">
      <button type="button" className="primary-button" disabled={disabled} onClick={() => respond(true)}><Check size={15} aria-hidden="true" />{t("friends.accept")}</button>
      <button type="button" className="icon-button" title={t("friends.reject")} aria-label={t("friends.rejectRequest", { name: profile.displayName })}
        disabled={disabled} onClick={() => respond(false)}><X size={18} aria-hidden="true" /></button>
      <button type="button" className="icon-button" title={t("friends.block")} aria-label={`${t("friends.block")}: ${profile.displayName}`}
        disabled={disabled} onClick={() => setBlock(true)}><ShieldBan size={17} aria-hidden="true" /></button>
    </span>
    {block && <div className="friends-confirm" role="group" aria-label={t("friends.confirmAction")}>
      <p>{t("friends.blockConfirm", { name: profile.displayName })}</p>
      <div><button type="button" className="secondary-button" disabled={disabled} onClick={() => setBlock(false)}>{t("friends.cancel")}</button>
        <button type="button" className="secondary-button danger" disabled={disabled}
          onClick={() => controls.send({ type: "action", action: { type: "block", profileId: profile.id } })}>{t("friends.block")}</button></div>
    </div>}
  </li>;
}

export function InvitationItem({ invitation, snapshot, controls, disabled }: ItemProps & { invitation: FriendInvitation; snapshot: SocialSnapshot }) {
  const navigate = useNavigate();
  const { from } = invitation;
  // what the room starts with, if they share it
  const song = snapshot.friends.find((friend) => friend.profile.id === from.id)?.presence.track?.title;
  return <li className="news-item" data-kind="invitation">
    <ProfileAvatar name={from.displayName} uri={from.avatarUri} />
    <span className="news-item-copy"><strong>{t("friendsPage.newsInvite", { name: from.displayName })}</strong>
      <small>{song ? t("listenAlong.inviteSong", { title: song })
        : t("friends.invitationExpiry", { n: Math.max(1, Math.ceil((invitation.expiresAtMs - Date.now()) / 60_000)) })}</small></span>
    <span className="news-item-actions">
      <button type="button" className="primary-button" disabled={disabled} title={t("friends.invitationPlaybackHint")}
        onClick={() => controls.send({ type: "acceptInvite", invitationId: invitation.id }, () => navigate("/listen"))}>{t("friends.joinInvite")}</button>
      <button type="button" className="icon-button" disabled={disabled} title={t("friends.dismissInvite")}
        aria-label={t("friends.dismissInviteFrom", { name: from.displayName })}
        onClick={() => controls.send({ type: "dismissInvite", invitationId: invitation.id })}><X size={18} aria-hidden="true" /></button>
    </span>
  </li>;
}

export function ShareItems({ shares, controls, disabled }: ItemProps & { shares: PlaylistShare[] }) {
  const navigate = useNavigate();
  const { localReady } = usePlaybackEngine();
  const { followed } = usePlaylistActions();
  const busy = disabled || followed.isPending;
  const dismiss = (share: PlaylistShare) => controls.send({ type: "action", action: { type: "dismissPlaylistShare", shareId: share.id } });
  const join = async (share: PlaylistShare) => {
    // no librespot: just open the page
    if (localReady) await followed.mutateAsync({ uri: share.playlist.uri, followed: true });
    dismiss(share);
    navigate(`/playlist/${encodeURIComponent(share.playlist.uri)}`, { state: { uri: share.playlist.uri, name: share.playlist.name, coverUri: share.playlist.coverUri ?? undefined } });
  };
  return <>
    {shares.map((share) => <li className="news-item" key={share.id}>
      <span className="news-item-art"><AlbumArt title="" image={share.playlist.coverUri ?? undefined} size="small" /></span>
      <span className="news-item-copy"><strong>{share.playlist.name}</strong><small>{t("playlists.sharesFrom", { name: share.from.displayName })}</small></span>
      <span className="news-item-actions">
        <button type="button" className="primary-button" disabled={busy} onClick={() => void join(share).catch(() => undefined)}>{t("playlists.join")}</button>
        <button type="button" className="icon-button" disabled={busy} title={t("playlists.decline")}
          aria-label={t("playlists.declineFrom", { name: share.from.displayName })} onClick={() => dismiss(share)}><X size={18} aria-hidden="true" /></button>
      </span>
    </li>)}
    {followed.isError && <li className="friends-inline-error" role="alert">{t("playlists.failed")}</li>}
  </>;
}
