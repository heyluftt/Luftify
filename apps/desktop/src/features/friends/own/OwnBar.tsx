import { AudioLines, ChevronDown, Eye, EyeOff, Pencil, Trophy, Wind, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { AlbumArt } from "../../../components/AlbumArt";
import { t } from "../../../i18n";
import { usePlayerStore } from "../../../stores/playerStore";
import { sharedTrack } from "../../listen-together/roomQueueBatch";
import { ACHIEVEMENTS } from "../achievements/achievements";
import { accentColor, nameAttrs, profileLook } from "../appearance";
import { Fold } from "../Fold";
import { FriendsOwnerPanel } from "../FriendsOwnerPanel";
import type { FriendsControls, SocialProfile, SocialSnapshot } from "../friendsTypes";
import { listenersText } from "../listen-along/listenAlong";
import { ProfileBanner } from "../ProfileBanner";
import { RoleAvatar, RoleBadges } from "../RoleBadge";
import { mainRole, managesRoles } from "../roles";
import { trackArtists, trackTitle } from "../rows/NowCard";
import { FriendCode } from "./FriendCode";
import { Medals } from "./Medals";
import { ProfileStudio } from "./ProfileStudio";
import { Visibility, presenceOf } from "./Visibility";

export type OwnPanel = "edit" | "medals" | "visibility" | "luft";

export function OwnBar({ snapshot, controls, offline, panel, onPanel, focusId, onOpenFriend, onProfile }: {
  snapshot: SocialSnapshot;
  controls: FriendsControls;
  offline: boolean;
  panel: OwnPanel | null;
  onPanel: (panel: OwnPanel | null) => void;
  // luft only
  focusId: string | null;
  onOpenFriend: (profileId: string) => void;
  onProfile: () => void;
}) {
  const { me, options } = snapshot;
  const [draft, setDraft] = useState<SocialProfile | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const [last, setLast] = useState(panel);
  if (panel && panel !== last) setLast(panel);
  const shown = panel === "edit" && draft ? draft : me;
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
    ...(luft || snapshot.server ? [{ key: "luft" as const, icon: Wind, label: t(luft ? "roles.ownerTitle" : "roles.devTitle") }] : []),
  ];

  return <section className="me-bar" data-role={mainRole(shown.roles)} data-accent={look.accent} data-open={panel ?? undefined}
    style={accentColor(look.color)} aria-labelledby="me-bar-name">
    <div className="me-top" onClick={(event) => { if (!(event.target as HTMLElement).closest("button, a")) fold(); }}>
      {look.banner ? <ProfileBanner profile={shown} className="me-banner" /> : <div className="me-glow" aria-hidden="true" />}
      <button type="button" className="friends-avatar-presence me-avatar" data-activity={dot} title={t("friendsPage.profile")}
        aria-label={t("friendsPage.profile")} onClick={onProfile}>
        <RoleAvatar name={shown.displayName} uri={shown.avatarUri} roles={shown.roles} size="lg" frame={look.frame} accent={look.accent}
          color={look.color} motion={look.avatarMedia} animate /><i />
      </button>
      <div className="me-id">
        <h2 id="me-bar-name"><span className="profile-name" {...nameAttrs(look, shown.displayName)}>{shown.displayName}</span>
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
    </div>
    <Fold open={panel !== null} id="me-panel" keep={unsaved}>
      {(last === "edit" || unsaved) && <div className="me-panel" hidden={last !== "edit"}>
        <ProfileStudio me={me} progress={snapshot.achievementProgress} nameChangeAt={snapshot.nameChangeAtMs ?? null} controls={controls} offline={offline} onPreview={(profile, changed) => { setDraft(profile); setUnsaved(changed); }} />
      </div>}
      {last !== "edit" && <div className="me-panel" data-panel={last ?? undefined} key={last}>
        {last === "medals" && <Medals snapshot={snapshot} />}
        {last === "visibility" && <Visibility snapshot={snapshot} controls={controls} disabled={offline} />}
        {last === "luft" && <FriendsOwnerPanel snapshot={snapshot} controls={controls} disabled={offline} focusId={focusId} onOpen={onOpenFriend} />}
      </div>}
    </Fold>
  </section>;
}
