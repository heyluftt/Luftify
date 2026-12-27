import { describe, expect, it } from "vitest";
import type { SocialSnapshot } from "../src/features/friends/friendsTypes";
import { claimNotices, settleNotices } from "../src/features/notices/noticeHistory";
import { acknowledgeNotice, pushNotice, unreadCount, useNotices } from "../src/features/notices/noticeStore";

describe("notice bell", () => {
  it("stops counting a chat once it was read in the conversation, and counts the next message again", () => {
    useNotices.setState({ notices: [], history: [], readAtMs: 0 });
    pushNotice({ id: "chat:a", kind: "chat", title: "Jess: hi" });
    expect(unreadCount(useNotices.getState())).toBe(1);
    acknowledgeNotice("chat:a");
    expect(unreadCount(useNotices.getState())).toBe(0);
    expect(useNotices.getState().history).toHaveLength(1);
    expect(useNotices.getState().notices).toHaveLength(0);
    pushNotice({ id: "chat:a", kind: "chat", title: "Jess: noch da?" });
    expect(unreadCount(useNotices.getState())).toBe(1);
  });
});

describe("kept notices", () => {
  it("brings them back for the same profile only, without message texts", () => {
    useNotices.setState({ notices: [], history: [], readAtMs: 0 });
    claimNotices("me");
    pushNotice({ id: "chat:a", kind: "chat", title: "Jess", text: "geheim" });
    expect(localStorage.getItem("luftify.notices.me")).not.toContain("geheim");
    claimNotices("other");
    expect(useNotices.getState().history).toEqual([]);
    claimNotices("me");
    expect(useNotices.getState().history.map((entry) => entry.title)).toEqual(["Jess"]);
  });

  it("drops the buttons of a request that was answered elsewhere", () => {
    useNotices.setState({ notices: [], history: [], readAtMs: 0 });
    pushNotice({ id: "request-1", kind: "friend", title: "Nele", action: { label: "", to: "/friends" }, ask: { type: "request", id: "1" } });
    settleNotices({ incomingRequests: [], invitations: [] } as unknown as SocialSnapshot);
    expect(useNotices.getState().history[0]?.ask).toBeUndefined();
  });
});
