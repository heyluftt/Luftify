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

export const isAchievement = (id: string): id is AchievementId => (ACHIEVEMENTS as readonly string[]).includes(id);
export const achievementName = (id: AchievementId) => `achievement.${id}` as MessageKey;
export const achievementHint = (id: AchievementId) => `achievement.${id}.hint` as MessageKey;
export const achievementDone = (id: AchievementId) => `achievement.${id}.done` as MessageKey;
