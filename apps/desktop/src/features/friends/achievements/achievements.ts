import { AudioLines, CalendarCheck, CalendarHeart, Clock, Crown, Disc3, Flame, Gem, HandHeart, Headphones, Hourglass, Library, ListMusic, Medal, MessageCircleHeart, MessagesSquare, Mountain, Music2, Orbit, Palette, Radio, Shell, SmilePlus, Sprout, Timer, Trophy, UserPlus, Users, UsersRound, type LucideIcon } from "lucide-react";
import type { MessageKey } from "../../../i18n";

export const ACHIEVEMENTS = [
  "first_friend", "circle", "styled", "song", "together", "along", "host", "collector",
  "listen_1", "listen_10", "listen_100", "tracks_100", "tracks_1000", "streak_7", "chatty",
  "listen_50", "listen_250", "listen_500", "tracks_500", "tracks_5000", "streak_3", "streak_30", "streak_100",
  "marathon", "circle_10", "duet", "chatty_500", "reactor", "legend",
] as const;
export type AchievementId = (typeof ACHIEVEMENTS)[number];
type Rewards = Record<string, AchievementId>;
// wie frame_reward, effect_reward und name_effect_reward im crate
export const FRAME_REWARDS: Rewards = {
  aurum: "collector", record: "listen_100", glass: "listen_50", bearing: "tracks_500", mercury: "duet", eclipse: "streak_30", horizon: "streak_100", kintsugi: "legend",
};
export const EFFECT_REWARDS: Rewards = { rain: "streak_3", spheres: "circle_10", smoke: "reactor", silk: "listen_500" };
export const NAME_EFFECT_REWARDS: Rewards = {
  fire: "streak_7", ice: "tracks_100", glitch: "chatty", gold: "listen_10", chrome: "listen_250", neon: "marathon", holo: "chatty_500", magma: "tracks_5000",
};
export interface Reward { kind: "frame" | "effect" | "name"; key: string }
export function rewardOf(id: AchievementId): Reward | undefined {
  for (const [kind, rewards] of [["frame", FRAME_REWARDS], ["effect", EFFECT_REWARDS], ["name", NAME_EFFECT_REWARDS]] as const) {
    const key = Object.keys(rewards).find((one) => rewards[one] === id);
    if (key) return { kind, key };
  }
  return undefined;
}

/** 1 bronze, 2 silver, 3 gold, 4 obsidian. */
interface AchievementInfo { icon: LucideIcon; color: string; tier: 1 | 2 | 3 | 4 }

export const ACHIEVEMENT_INFO: Record<AchievementId, AchievementInfo> = {
  first_friend: { icon: UserPlus, color: "mint", tier: 1 },
  circle: { icon: Users, color: "sky", tier: 2 },
  styled: { icon: Palette, color: "violet", tier: 1 },
  song: { icon: Music2, color: "rose", tier: 1 },
  together: { icon: Headphones, color: "amber", tier: 1 },
  along: { icon: AudioLines, color: "coral", tier: 1 },
  host: { icon: Radio, color: "slate", tier: 2 },
  collector: { icon: Trophy, color: "gold", tier: 2 },
  listen_1: { icon: Timer, color: "mint", tier: 1 },
  listen_10: { icon: Clock, color: "sky", tier: 2 },
  listen_100: { icon: Disc3, color: "gold", tier: 3 },
  tracks_100: { icon: ListMusic, color: "violet", tier: 2 },
  tracks_1000: { icon: Flame, color: "coral", tier: 3 },
  streak_7: { icon: CalendarCheck, color: "amber", tier: 2 },
  chatty: { icon: MessagesSquare, color: "rose", tier: 2 },
  listen_50: { icon: Hourglass, color: "sky", tier: 2 },
  listen_250: { icon: Shell, color: "slate", tier: 3 },
  listen_500: { icon: Gem, color: "rose", tier: 4 },
  tracks_500: { icon: Library, color: "mint", tier: 3 },
  tracks_5000: { icon: Mountain, color: "coral", tier: 4 },
  streak_3: { icon: Sprout, color: "mint", tier: 1 },
  streak_30: { icon: CalendarHeart, color: "amber", tier: 3 },
  streak_100: { icon: Orbit, color: "violet", tier: 4 },
  marathon: { icon: Medal, color: "sky", tier: 2 },
  circle_10: { icon: UsersRound, color: "sky", tier: 3 },
  duet: { icon: HandHeart, color: "rose", tier: 3 },
  chatty_500: { icon: MessageCircleHeart, color: "violet", tier: 3 },
  reactor: { icon: SmilePlus, color: "amber", tier: 2 },
  legend: { icon: Crown, color: "gold", tier: 4 },
};

export const ACHIEVEMENT_GROUPS: { key: "friends" | "listening" | "profile"; ids: AchievementId[] }[] = [
  { key: "listening", ids: ["listen_1", "listen_10", "listen_50", "listen_100", "listen_250", "listen_500", "tracks_100", "tracks_500", "tracks_1000", "tracks_5000",
    "streak_3", "streak_7", "streak_30", "streak_100", "marathon"] },
  { key: "friends", ids: ["first_friend", "circle", "circle_10", "together", "along", "host", "duet", "chatty", "chatty_500", "reactor"] },
  { key: "profile", ids: ["styled", "song", "collector", "legend"] },
];

export const isAchievement = (id: string): id is AchievementId => (ACHIEVEMENTS as readonly string[]).includes(id);
export const achievementName = (id: AchievementId) => `achievement.${id}` as MessageKey;
export const achievementHint = (id: AchievementId) => `achievement.${id}.hint` as MessageKey;
export const achievementDone = (id: AchievementId) => `achievement.${id}.done` as MessageKey;
