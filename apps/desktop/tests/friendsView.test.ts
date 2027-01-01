import { describe, expect, it } from "vitest";
import { friendsView } from "../src/features/friends/friendsView";
import type { FriendsStatus, SocialSnapshot } from "../src/features/friends/friendsTypes";
import { listenErrorText } from "../src/features/listen-together/listenTexts";

const status = (connection: FriendsStatus["connection"], error: string | null = null, snapshot: SocialSnapshot | null = null): FriendsStatus =>
  ({ serverUrl: "", connection, error, snapshot });

describe("friends page without an answer", () => {
  it("only offers to sign up when there is no usable profile", () => {
    expect(friendsView(undefined)).toBeUndefined();
    expect(friendsView(status("inactive"))).toBe("signUp");
    expect(friendsView(status("connecting"))).toBe("connecting");
    expect(friendsView(status("offline", "friends.error.unreachable"))).toBe("away");
    expect(friendsView(status("offline", "friends.error.credentialsUnavailable"))).toBe("signUp");
    expect(friendsView(status("offline", "friends.error.unauthorized"))).toBe("signUp");
    expect(friendsView(status("offline", "friends.error.unreachable", {} as SocialSnapshot))).toBe("ready");
  });
});

it("never shows raw room errors", () => {
  expect(listenErrorText("The provider rejected the action: nope")).toBe(listenErrorText("listen.error.generic"));
  expect(listenErrorText("listen.error.trackFailed")).toContain("Song");
  expect(listenErrorText(null)).toBeUndefined();
});
