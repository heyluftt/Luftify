import type { FriendsStatus } from "./friendsTypes";

export type FriendsView = "ready" | "signUp" | "connecting" | "away";

// signing up again repairs these
const PROFILE_LOST = ["friends.error.credentialsUnavailable", "friends.error.unauthorized"];

export function friendsView(status: FriendsStatus | undefined): FriendsView | undefined {
  if (!status) return undefined;
  if (status.snapshot) return "ready";
  if (status.connection === "inactive" || PROFILE_LOST.includes(status.error ?? "")) return "signUp";
  return status.connection === "connecting" ? "connecting" : "away";
}
