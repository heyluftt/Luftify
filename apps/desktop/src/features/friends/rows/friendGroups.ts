import { matchesEveryWord } from "../../textMatch";
import type { FriendEntry } from "../friendsTypes";
import { isActive } from "../profile/friendStatus";
import { mainRole } from "../roles";

export type FriendGroup = "listening" | "online" | "offline";
export const GROUPS: FriendGroup[] = ["listening", "online", "offline"];

export function groupOf(friend: FriendEntry, offline: boolean): FriendGroup {
  if (!offline && friend.presence.track && friend.presence.isPlaying) return "listening";
  return isActive(friend, offline) ? "online" : "offline";
}

export function groupFriends(friends: FriendEntry[], offline: boolean, search = "") {
  const words = search.trim();
  const groups: Record<FriendGroup, FriendEntry[]> = { listening: [], online: [], offline: [] };
  for (const friend of friends) {
    if (words && !matchesEveryWord(words, friend.profile.displayName, friend.profile.friendCode)) continue;
    groups[groupOf(friend, offline)].push(friend);
  }
  for (const key of GROUPS) {
    groups[key].sort((a, b) => Number(Boolean(mainRole(b.profile.roles))) - Number(Boolean(mainRole(a.profile.roles)))
      || a.profile.displayName.localeCompare(b.profile.displayName));
  }
  return groups;
}

export const compactOffline = (groups: Record<FriendGroup, FriendEntry[]>) =>
  groups.offline.length > 3 && groups.listening.length + groups.online.length > 0;
