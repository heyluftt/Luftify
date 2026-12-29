import { t } from "../../i18n";
import type { SocialProfile, SocialSnapshot } from "../friends/friendsTypes";
import type { ListenTogetherStatus } from "../listen-together/listenTogetherTypes";
import type { ProblemReportSummary } from "../problem-report/problemReportApi";
import { profileLook } from "../friends/appearance";
import type { AppNotice, NoticePerson } from "./noticeStore";
import { achievementDone, achievementName, isAchievement } from "../friends/achievements/achievements";

export interface NoticeChanges { push: AppNotice[]; dismiss: string[] }

const none = (): NoticeChanges => ({ push: [], dismiss: [] });
export function noticePerson(profile: SocialProfile): NoticePerson {
  const { frame, accent, color } = profileLook(profile);
  return { name: profile.displayName, avatarUri: profile.avatarUri, roles: profile.roles, frame, accent, color };
}
const from = (profile: SocialProfile) => ({ person: noticePerson(profile), title: profile.displayName });

/** What changed between two friends snapshots that is worth a notice. */
export function friendChanges(before: SocialSnapshot, after: SocialSnapshot, now = Date.now()): NoticeChanges {
  const changes = none();
  const known = new Set(before.incomingRequests.map((request) => request.id));
  for (const request of after.incomingRequests) {
    if (!known.has(request.id)) changes.push.push({
      id: `request-${request.id}`, kind: "friend", ...from(request.profile), text: t("notice.request"), ask: { type: "request", id: request.id },
      action: { label: t("notice.view"), to: "/friends" },
    });
  }
  const still = new Set(after.incomingRequests.map((request) => request.id));
  changes.dismiss.push(...[...known].filter((id) => !still.has(id)).map((id) => `request-${id}`));

  const waiting = new Set(before.outgoingRequests.map((request) => request.profile.id));
  const friends = new Set(before.friends.map((friend) => friend.profile.id));
  for (const friend of after.friends) {
    if (waiting.has(friend.profile.id) && !friends.has(friend.profile.id)) changes.push.push({
      id: `accepted-${friend.profile.id}`, kind: "friend", ...from(friend.profile), text: t("notice.accepted"),
      action: { label: t("notice.view"), to: "/friends" },
    });
  }

  const invited = new Set(before.invitations.map((invitation) => invitation.id));
  for (const invitation of after.invitations) {
    const song = after.friends.find((friend) => friend.profile.id === invitation.from.id)?.presence?.track;
    if (!invited.has(invitation.id) && invitation.expiresAtMs > now) changes.push.push({
      id: `invite-${invitation.id}`, kind: "invite", ...from(invitation.from), coverUri: song?.coverUri ?? undefined, ask: { type: "invite", id: invitation.id },
      text: song?.title ? t("friends.invitationNoticeSong", { title: song.title }) : t("friends.invitationNotice"),
      action: { label: t("friends.viewInvitation"), to: "/friends#invitations" },
      untilMs: invitation.expiresAtMs,
    });
  }
  const open = new Set(after.invitations.map((invitation) => invitation.id));
  changes.dismiss.push(...[...invited].filter((id) => !open.has(id)).map((id) => `invite-${id}`));

  const shared = new Set((before.playlistShares ?? []).map((share) => share.id));
  for (const share of after.playlistShares ?? []) {
    if (!shared.has(share.id)) changes.push.push({
      id: `playlist-${share.id}`, kind: "playlist", ...from(share.from), coverUri: share.playlist.coverUri ?? undefined,
      text: t("playlists.sharedNotice", { playlist: share.playlist.name }),
      action: { label: t("playlists.view"), to: "/friends#playlist-shares" },
    });
  }
  const sharing = new Set((after.playlistShares ?? []).map((share) => share.id));
  changes.dismiss.push(...[...shared].filter((id) => !sharing.has(id)).map((id) => `playlist-${id}`));

  const listening = new Set(before.listeners ?? []);
  for (const id of after.listeners ?? []) {
    const profile = after.friends.find((friend) => friend.profile.id === id)?.profile;
    if (!listening.has(id) && profile) changes.push.push({
      id: `along-${id}`, kind: "along", ...from(profile), text: t("listenAlong.notice"),
    });
  }
  return changes;
}

/** Achievements reached since the last snapshot; shown on every page. */
export function achievementChanges(before: SocialSnapshot, after: SocialSnapshot): NoticeChanges {
  const changes = none();
  const known = new Set(before.me.achievements ?? []);
  for (const id of after.me.achievements ?? []) {
    if (!known.has(id) && isAchievement(id)) changes.push.push({
      id: `achievement-${id}`, kind: "achievement",
      title: t(achievementName(id)), text: `${t("achievements.unlocked")} · ${t(achievementDone(id))}`,
      action: { label: t("notice.view"), to: "/friends#achievements" },
    });
  }
  return changes;
}

/**
 * Who came and went in your room, and who leads it. Names rather than ids:
 * a member who reconnects comes back under a new id.
 */
export function roomChanges(before: ListenTogetherStatus, after: ListenTogetherStatus): NoticeChanges {
  const changes = none();
  if (!before.roomId || before.roomId !== after.roomId || after.connection !== "online") return changes;
  if (before.role !== "host" && after.role === "host") {
    changes.push.push({ id: `host-${after.roomId}`, kind: "host", title: t("notice.youHost") });
  } else if (after.role === "guest" && after.hostName && before.hostName && after.hostName !== before.hostName) {
    changes.push.push({ id: `host-${after.roomId}`, kind: "host", title: after.hostName, text: t("notice.newHost") });
  }
  const others = (status: ListenTogetherStatus) => status.participants.filter((p) => p.id !== status.youId);
  const was = others(before);
  const now = others(after);
  const face = (list: typeof now, name: string) => {
    const member = list.find((p) => p.displayName === name);
    return { name, avatarUri: member?.avatarUri, roles: member?.roles };
  };
  for (const name of difference(now.map((p) => p.displayName), was.map((p) => p.displayName))) {
    changes.push.push({ id: `joined-${after.roomId}-${name}`, kind: "room", person: face(now, name), title: name, text: t("notice.joined") });
  }
  for (const name of difference(was.map((p) => p.displayName), now.map((p) => p.displayName))) {
    changes.push.push({ id: `left-${after.roomId}-${name}`, kind: "room", person: face(was, name), title: name, text: t("notice.left") });
  }
  return changes;
}

/** New problem reports for Luft. */
export function reportChanges(before: ProblemReportSummary[], after: ProblemReportSummary[]): NoticeChanges {
  const changes = none();
  const known = new Set(before.map((report) => report.id));
  for (const report of after) {
    if (!known.has(report.id)) changes.push.push({
      id: `report-${report.id}`, kind: "report",
      title: report.reporterName, text: t("notice.report"),
      action: { label: t("notice.view"), to: "/friends#luft" },
    });
  }
  return changes;
}

/** Names in `a` more often than in `b`. */
function difference(a: string[], b: string[]): string[] {
  const left = [...b];
  return a.filter((name) => {
    const index = left.indexOf(name);
    if (index < 0) return true;
    left.splice(index, 1);
    return false;
  });
}
