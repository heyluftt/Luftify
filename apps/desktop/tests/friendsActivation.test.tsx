import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FriendsActivation } from "../src/features/friends/FriendsActivation";
import { RestoreForm } from "../src/features/friends/recovery/RestoreForm";
import type { FriendsControls, FriendsStatus } from "../src/features/friends/friendsTypes";

vi.mock("../src/services/desktopApi", () => ({ desktopApi: { settings: () => Promise.resolve({}) } }));

describe("friends sign-up", () => {
  afterEach(cleanup);

  it("sends the friend request after the profile is there", async () => {
    const send = vi.fn<FriendsControls["send"]>();
    render(<QueryClientProvider client={new QueryClient()}>
      <FriendsActivation status={{} as FriendsStatus} controls={{ pending: false, send }} />
    </QueryClientProvider>);
    await vi.waitFor(() => expect(screen.getAllByRole("textbox")[0]).toBeEnabled());
    const [name, code] = screen.getAllByRole("textbox");
    fireEvent.change(name!, { target: { value: "Mia" } });
    fireEvent.change(code!, { target: { value: "luft" } });
    fireEvent.submit(name!.closest("form")!);
    expect(send).toHaveBeenCalledTimes(1);
    send.mock.calls[0]![1]!({} as FriendsStatus);
    expect(send).toHaveBeenLastCalledWith({ type: "action", action: { type: "request", friendCode: "LF-LUFT" } });
  });

  it("says when a recovery code is wrong", () => {
    const onRestore = vi.fn();
    render(<RestoreForm pending={false} onRestore={onRestore} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "ABC" } });
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("alert")).toHaveTextContent("Das ist kein gültiger Code.");
    expect(onRestore).not.toHaveBeenCalled();
  });
});
