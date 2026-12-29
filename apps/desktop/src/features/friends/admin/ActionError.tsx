import { useMutationState } from "@tanstack/react-query";
import { useState } from "react";
import { friendsApi } from "../friendsApi";
import type { FriendsOperation, SocialAction } from "../friendsTypes";
import { friendsErrorText } from "../useFriends";

/** The page shows errors at the very top, far away from here. */
export function ActionError({ of, person }: { of: SocialAction["type"][]; person?: string }) {
  const [since] = useState(Date.now);
  const last = useMutationState({ filters: { predicate: ({ options }) => options.mutationFn === friendsApi.run }, select: ({ state }) => state }).at(-1);
  const operation = last?.variables as FriendsOperation | undefined;
  if (last?.status !== "error" || last.submittedAt < since || operation?.type !== "action") return null;
  const { action } = operation;
  if (!of.includes(action.type) || person && !("profileId" in action && action.profileId === person)) return null;
  return <p className="friends-inline-error" role="alert">{friendsErrorText(last.error)}</p>;
}
