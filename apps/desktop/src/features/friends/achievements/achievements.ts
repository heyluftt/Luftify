import { AudioLines, CalendarCheck, Clock, Disc3, Flame, Headphones, ListMusic, MessagesSquare, Music2, Palette, Radio, Timer, Trophy, UserPlus, Users, type LucideIcon } from "lucide-react";
import type { MessageKey } from "../../../i18n";

/** Mirrors ACHIEVEMENTS in luft-listen-together, in display order. */
export const ACHIEVEMENTS = [
  "first_friend", "circle", "styled", "song", "together", "along", "host", "collector",
  "listen_1", "listen_10", "listen_100", "tracks_100", "tracks_1000", "streak_7", "chatty",
] as const;
export type AchievementId = (typeof ACHIEVEMENTS)[number];
// wie frame_reward im crate
export const FRAME_REWARDS: Record<string, AchievementId> = { aurum: "collector", record: "listen_100" };
export const NAME_EFFECT_REWARDS: Record<string, AchievementId> = { fire: "streak_7", ice: "tracks_100", glitch: "chatty", gold: "listen_10" };
const rewardOf = (rewards: Record<string, AchievementId>) => (id: AchievementId) => Object.keys(rewards).find((key) => rewards[key] === id);
export const rewardFrame = rewardOf(FRAME_REWARDS);
export const rewardNameEffect = rewardOf(NAME_EFFECT_REWARDS);

interface AchievementInfo { icon: LucideIcon; color: string }

/** Icon and badge colour; colours are the badge palette keys from roles.css. */
export const ACHIEVEMENT_INFO: Record<AchievementId, AchievementInfo> = {
  first_friend: { icon: UserPlus, color: "mint" },
  circle: { icon: Users, color: "sky" },
  styled: { icon: Palette, color: "violet" },
  song: { icon: Music2, color: "rose" },
  together: { icon: Headphones, color: "amber" },
  along: { icon: AudioLines, color: "coral" },
  host: { icon: Radio, color: "slate" },
  collector: { icon: Trophy, color: "gold" },
  listen_1: { icon: Timer, color: "mint" },
  listen_10: { icon: Clock, color: "sky" },
  listen_100: { icon: Disc3, color: "gold" },
  tracks_100: { icon: ListMusic, color: "violet" },
  tracks_1000: { icon: Flame, color: "coral" },
  streak_7: { icon: CalendarCheck, color: "amber" },
  chatty: { icon: MessagesSquare, color: "rose" },
};

export const ACHIEVEMENT_GROUPS: { key: "friends" | "listening" | "profile"; ids: AchievementId[] }[] = [
  { key: "listening", ids: ["listen_1", "listen_10", "listen_100", "tracks_100", "tracks_1000", "streak_7"] },
  { key: "friends", ids: ["first_friend", "circle", "together", "along", "host", "chatty"] },
  { key: "profile", ids: ["styled", "song", "collector"] },
];

export const isAchievement = (id: string): id is AchievementId => (ACHIEVEMENTS as readonly string[]).includes(id);
export const achievementName = (id: AchievementId) => `achievement.${id}` as MessageKey;
export const achievementHint = (id: AchievementId) => `achievement.${id}.hint` as MessageKey;
