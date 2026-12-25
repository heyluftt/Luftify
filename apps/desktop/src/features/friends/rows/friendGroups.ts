import { matchesEveryWord } from "../../textMatch";
import type { FriendEntry } from "../friendsTypes";
import { isActive } from "../profile/friendStatus";
import { mainRole } from "../roles";

export type FriendGroup = "listening" | "online" | "offline";
export type FriendSection = "pinned" | FriendGroup;
export const SECTIONS: FriendSection[] = ["pinned", "listening", "online", "offline"];
export type Sections = Record<FriendSection, FriendEntry[]>;

export function groupOf(friend: FriendEntry, offline: boolean): FriendGroup {
  if (!offline && friend.presence.track && friend.presence.isPlaying) return "listening";
  return isActive(friend, offline) ? "online" : "offline";
}

const rank = (list: string[], id: string) => { const at = list.indexOf(id); return at < 0 ? list.length : at; };

export function groupFriends(friends: FriendEntry[], offline: boolean, search = "", prefs: { pinned: string[]; order: string[] } = { pinned: [], order: [] }) {
  const words = search.trim();
  const sections: Sections = { pinned: [], listening: [], online: [], offline: [] };
  for (const friend of friends) {
    if (words && !matchesEveryWord(words, friend.profile.displayName, friend.profile.friendCode)) continue;
    sections[prefs.pinned.includes(friend.profile.id) ? "pinned" : groupOf(friend, offline)].push(friend);
  }
  for (const key of SECTIONS) {
    const list = key === "pinned" ? prefs.pinned : prefs.order;
    sections[key].sort((a, b) => rank(list, a.profile.id) - rank(list, b.profile.id)
      || Number(Boolean(mainRole(b.profile.roles))) - Number(Boolean(mainRole(a.profile.roles)))
      || a.profile.displayName.localeCompare(b.profile.displayName));
  }
  return sections;
}

export const compactOffline = (sections: Sections) =>
  sections.offline.length > 3 && sections.pinned.length + sections.listening.length + sections.online.length > 0;

// the dragged one takes the place of the one its over
export function moved(list: string[], id: string, over: string) {
  const from = list.indexOf(id);
  const to = list.indexOf(over);
  if (from < 0 || to < 0 || from === to) return null;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
