import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { armFirstClose, firstCloseOpen } from "../src/layouts/firstClose";

const api = vi.hoisted(() => ({ settings: vi.fn(), saveSettings: vi.fn() }));
vi.mock("../src/services/desktopApi", () => ({ desktopApi: api }));

describe("first close", () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); api.saveSettings.mockResolvedValue(undefined); });

  it("asks new listeners once", async () => {
    localStorage.setItem("luft.close-ask", "pending");
    api.settings.mockResolvedValue({ closeBehavior: "minimizeToTray" });
    await armFirstClose(new QueryClient());
    expect(api.saveSettings).toHaveBeenCalledWith({ closeBehavior: "ask" });
    expect(firstCloseOpen()).toBe(true);
  });

  it("leaves everybody else and own choices alone", async () => {
    await armFirstClose(new QueryClient());
    expect(api.settings).not.toHaveBeenCalled();
    localStorage.setItem("luft.close-ask", "pending");
    api.settings.mockResolvedValue({ closeBehavior: "exit" });
    await armFirstClose(new QueryClient());
    expect(api.saveSettings).not.toHaveBeenCalled();
    expect(firstCloseOpen()).toBe(false);
  });
});
