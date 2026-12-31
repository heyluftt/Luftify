import type { MessageKey } from "../../../i18n";
import type { AchievementId } from "./achievements";

export const FAMILIES = ["hours", "songs", "streak", "marathon", "friends", "together", "words", "style", "collection"] as const;
export type FamilyKey = (typeof FAMILIES)[number];
/** 1 bronze, 2 silver, 3 gold, 4 obsidian, 5 prism. */
export type Metal = 1 | 2 | 3 | 4 | 5;

interface Family { ids: readonly AchievementId[]; metals: readonly Metal[] }

export const FAMILY_INFO: Record<FamilyKey, Family> = {
  hours: { ids: ["listen_1", "listen_10", "listen_50", "listen_100", "listen_250", "listen_500"], metals: [1, 2, 2, 3, 4, 5] },
  songs: { ids: ["tracks_100", "tracks_500", "tracks_1000", "tracks_5000"], metals: [1, 2, 3, 5] },
  streak: { ids: ["streak_3", "streak_7", "streak_30", "streak_100"], metals: [1, 2, 3, 5] },
  marathon: { ids: ["marathon"], metals: [3] },
  friends: { ids: ["first_friend", "circle", "circle_10"], metals: [1, 2, 3] },
  together: { ids: ["along", "together", "host", "duet"], metals: [1, 2, 3, 4] },
  words: { ids: ["chatty", "reactor", "chatty_500"], metals: [1, 2, 3] },
  style: { ids: ["styled", "song"], metals: [1, 2] },
  collection: { ids: ["collector", "legend"], metals: [3, 5] },
};

export const familyName = (key: FamilyKey) => `achievements.family.${key}` as MessageKey;

const PLACE = new Map(FAMILIES.flatMap((key) => FAMILY_INFO[key].ids.map((id, index) => [id, { family: key, stage: index + 1, metal: FAMILY_INFO[key].metals[index]! }] as const)));

export interface PinLook { family: FamilyKey; stage: number; metal: Metal }
export const pinLook = (id: AchievementId): PinLook => PLACE.get(id)!;

/** The highest reached one of a family. */
export function bestOf(key: FamilyKey, reached: readonly string[] | undefined): AchievementId | undefined {
  return [...FAMILY_INFO[key].ids].reverse().find((id) => reached?.includes(id));
}

/** One pin per family. */
export const pinsOf = (reached: readonly string[] | undefined): AchievementId[] =>
  FAMILIES.flatMap((key) => bestOf(key, reached) ?? []);
