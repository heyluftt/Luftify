import type { AchievementState } from "../friendsTypes";
import type { AchievementId } from "./achievements";
import { FAMILIES, FAMILY_INFO, pinLook, type FamilyKey } from "./families";

export interface Stage {
  id: AchievementId;
  done: boolean;
  at?: number | undefined;
  progress: number;
  // nur wo gezählt wird
  goal?: number | undefined;
  // 0 bis 1
  share: number;
}

export interface FamilyState { key: FamilyKey; stages: Stage[]; best?: Stage | undefined; next?: Stage | undefined }

export function familyStates(reached: readonly string[] | undefined, progress: readonly AchievementState[] | undefined): FamilyState[] {
  const known = new Map(progress?.map((state) => [state.id, state]));
  return FAMILIES.map((key) => {
    const stages = FAMILY_INFO[key].ids.map((id): Stage => {
      const state = known.get(id);
      const done = Boolean(state?.unlockedAtMs || reached?.includes(id));
      const goal = state && state.goal > 1 ? state.goal : undefined;
      const count = Math.min(goal ?? 1, state?.progress ?? 0);
      return { id, done, at: state?.unlockedAtMs ?? undefined, progress: count, goal, share: done ? 1 : goal ? count / goal : 0 };
    });
    return { key, stages, best: stages.filter((stage) => stage.done).at(-1), next: stages.find((stage) => !stage.done) };
  });
}

// am nächsten dran, sonst der edelste
export function nearestFamily(families: readonly FamilyState[]): FamilyKey {
  const open = families.filter((family) => family.next?.share).sort((a, b) => b.next!.share - a.next!.share);
  const finest = families.filter((family) => family.best).sort((a, b) => pinLook(b.best!.id).metal - pinLook(a.best!.id).metal);
  return (open[0] ?? finest[0] ?? families[0]!).key;
}
