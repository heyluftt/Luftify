import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => true }));
vi.mock("../src/services/clientLog", () => ({ logClientError: log }));
import { watchPageGaps } from "../src/features/problem-report/pageGaps";

const freeze = (ms: number) => vi.setSystemTime(Date.now() + ms);

describe("page gaps", () => {
  let focused = true;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "requestAnimationFrame", "Date"] });
    log.mockClear();
    focused = true;
    const start = Date.now();
    vi.spyOn(performance, "now").mockImplementation(() => Date.now() - start);
    vi.spyOn(document, "hasFocus").mockImplementation(() => focused);
    location.hash = "#/playlist/secret";
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("logs a freeze once with its length and page, then collects for a minute", () => {
    watchPageGaps();
    vi.advanceTimersByTime(3_100);
    expect(log).not.toHaveBeenCalled();
    freeze(2_500);
    vi.advanceTimersByTime(1_000);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]![1]).toMatch(/froze 2\d00 ms, playlist, .*1x$/);
    expect(log.mock.calls[0]![1]).not.toContain("secret");
    freeze(3_000);
    vi.advanceTimersByTime(30_000);
    expect(log).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(40_000);
    expect(log).toHaveBeenCalledTimes(2);
  });

  it("ignores sleep and windows nobody looks at", () => {
    watchPageGaps();
    vi.advanceTimersByTime(2_000);
    freeze(3_600_000);
    vi.advanceTimersByTime(2_000);
    focused = false;
    vi.advanceTimersByTime(2_000);
    freeze(5_000);
    vi.advanceTimersByTime(2_000);
    expect(log).not.toHaveBeenCalled();
  });
});
