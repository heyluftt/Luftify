import { AudioLines, ChevronDown, Eye, EyeOff, Pencil, Smartphone, Trophy, Wind, type LucideIcon } from "lucide-react";
import { memo } from "react";
import { AlbumArt } from "../../../components/AlbumArt";
import { t } from "../../../i18n";
import { usePlayerStore } from "../../../stores/playerStore";
import { sharedTrack } from "../../listen-together/roomQueueBatch";
import { ACHIEVEMENTS } from "../achievements/achievements";
import { profileLook } from "../appearance";
import type { SocialProfile, SocialSnapshot } from "../friendsTypes";
import { listenersText } from "../listen-along/listenAlong";
import { ProfileBanner } from "../ProfileBanner";
import { RoleAvatar, RoleBadges } from "../RoleBadge";
import { managesRoles } from "../roles";
import { trackArtists, trackTitle } from "../rows/NowCard";
import { ProfileName } from "../profile/ProfileName";
import { FriendCode } from "./FriendCode";
import type { OwnPanel } from "./OwnBar";
import { presenceOf } from "./Visibility";

export const OwnHead = memo(function OwnHead({ snapshot, shown, offline, panel, unsaved, onPanel, onProfile }: {
  snapshot: SocialSnapshot;
  // me or the draft
  shown: SocialProfile;
  offline: boolean;
  panel: OwnPanel | null;
  unsaved: boolean;
  onPanel: (panel: OwnPanel | null) => void;
  onProfile: () => void;
}) {
  const { me, options } = snapshot;
  const look = profileLook(shown);
  const playback = usePlayerStore((state) => state.playback);
  const shares = options.shareListening && options.presenceMode !== "invisible";
  const track = !offline && shares && playback?.isPlaying && playback.currentItem ? sharedTrack(playback.currentItem) : null;
  const listeners = listenersText(snapshot);
  const presence = presenceOf(options);
  const dot = offline || !options.shareOnline ? "offline" : presence.dot;
  const luft = managesRoles(me);
  const fold = () => { if (panel) onPanel(null); else if (!offline) onPanel("edit"); };

  const tools: { key: OwnPanel; icon: LucideIcon; label: string; count?: string; disabled?: boolean }[] = [
    { key: "edit", icon: Pencil, label: t("friendsPage.design"), disabled: offline },
    { key: "medals", icon: Trophy, label: t("achievements.tab"), count: `${me.achievements?.length ?? 0}/${ACHIEVEMENTS.length}` },
    { key: "visibility", icon: Eye, label: t("friendsPage.visibility") },
    { key: "devices", icon: Smartphone, label: t("friendsPage.devices") },
    ...(luft || snapshot.server ? [{ key: "luft" as const, icon: Wind, label: t(luft ? "roles.ownerTitle" : "roles.devTitle") }] : []),
  ];

  return <div className="me-top" onClick={(event) => { if (!(event.target as HTMLElement).closest("button, a")) fold(); }}>
    {look.banner ? <ProfileBanner profile={shown} className="me-banner" /> : <div className="me-glow" aria-hidden="true" />}
    <button type="button" className="friends-avatar-presence me-avatar" data-activity={dot} title={t("friendsPage.profile")}
      aria-label={t("friendsPage.profile")} onClick={onProfile}>
      <RoleAvatar name={shown.displayName} uri={shown.avatarUri} roles={shown.roles} size="lg" frame={look.frame} accent={look.accent}
        color={look.color} motion={look.avatarMedia} animate /><i />
    </button>
    <div className="me-id">
      <h2 id="me-bar-name"><ProfileName look={look} name={shown.displayName} />
        <RoleBadges roles={shown.roles} badges={shown.badges} quests={shown.achievements} shown={shown.style?.shownBadges} size="md" limit={4} />
      </h2>
      {shown.bio ? <p className="me-bio">{look.emoji && <span className="profile-emoji">{look.emoji}</span>}{shown.bio}</p>
        : panel !== "edit" && <button type="button" className="text-button me-bio-empty" disabled={offline} onClick={() => onPanel("edit")}>{t("ownProfile.addStatus")}</button>}
      <div className="me-now">
        <button type="button" className="me-status" onClick={() => onPanel(panel === "visibility" ? null : "visibility")} title={t("activity.mode.label")}>
          <i data-activity={dot} aria-hidden="true" />{t(offline ? "friends.disconnected" : presence.label)}
        </button>
        {track ? <span className="me-track"><AlbumArt title={trackTitle(track)} image={track.coverUri} size="tiny" />{trackTitle(track)} · {trackArtists(track)}</span>
          : !shares && <span className="me-private"><EyeOff size={13} aria-hidden="true" />{t("friendsPage.privateListening")}</span>}
        {listeners && <span className="me-listeners"><AudioLines size={13} aria-hidden="true" />{listeners}</span>}
      </div>
    </div>
    <div className="me-side">
      <FriendCode code={me.friendCode} />
      <div className="me-tools">
        {tools.map(({ key, icon: Icon, label, count, disabled }) => <button key={key} type="button" className="me-tool" data-role={key === "luft" ? "luft" : undefined}
          aria-expanded={panel === key} aria-controls="me-panel" disabled={disabled} onClick={() => onPanel(panel === key ? null : key)}>
          <Icon size={15} aria-hidden="true" />{label}{count && <small>{count}</small>}
          {key === "edit" && unsaved && <i className="me-tool-dot" role="img" aria-label={t("appearance.unsaved")} title={t("appearance.unsaved")} />}
        </button>)}
        <button type="button" className="me-tool me-fold" aria-expanded={panel !== null} aria-controls="me-panel" disabled={offline && !panel}
          title={t(panel ? "friendsPage.close" : "friendsPage.design")} aria-label={t(panel ? "friendsPage.close" : "friendsPage.design")} onClick={fold}>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  </div>;
});
