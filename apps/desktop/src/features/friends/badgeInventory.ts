import { isAchievement, type AchievementId } from "./achievements/achievements";
import { pinLook, pinsOf } from "./achievements/families";
import type { BadgeDefinition } from "./friendsTypes";
import { knownRoles } from "./roles";

/** Mirrors MAX_SHOWN_BADGES in luft-listen-together. */
export const MAX_SHOWN_BADGES = 6;

export type OwnedBadge =
  | { key: string; kind: "role"; role: ReturnType<typeof knownRoles>[number] }
  | { key: string; kind: "badge"; badge: BadgeDefinition }
  | { key: string; kind: "quest"; quest: AchievementId };

/** Everything a profile owns: its roles in rank order, Luft's badges, then one pin per achievement family. */
export function ownedBadges(profile: {
  roles?: readonly string[] | undefined;
  badges?: readonly string[] | undefined;
  achievements?: readonly string[] | undefined;
}, catalog: readonly BadgeDefinition[]): OwnedBadge[] {
  return [
    ...knownRoles(profile.roles).map((role) => ({ key: `role:${role}`, kind: "role" as const, role })),
    ...(profile.badges ?? []).flatMap((id) => {
      const badge = catalog.find((entry) => entry.id === id);
      return badge ? [{ key: `badge:${id}`, kind: "badge" as const, badge }] : [];
    }),
    ...pinsOf(profile.achievements).map((quest) => ({ key: `quest:${quest}`, kind: "quest" as const, quest })),
  ];
}

const familyOf = (key: string) => {
  const id = key.startsWith("quest:") ? key.slice(6) : "";
  return isAchievement(id) ? pinLook(id).family : undefined;
};

/** What is shown, in order: the chosen ones still owned, or all without a choice. A chosen pin moves up with its family. */
export function shownBadges(owned: OwnedBadge[], shown: readonly string[] | null | undefined): OwnedBadge[] {
  if (!shown) return owned;
  const found = shown.flatMap((key) => {
    const family = familyOf(key);
    return owned.filter((badge) => family ? badge.kind === "quest" && pinLook(badge.quest).family === family : badge.key === key);
  });
  return [...new Set(found)];
}
