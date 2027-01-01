import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useDayStart } from "../src/hooks/useDayStart";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const midnight = (date: number) => new Date(2027, 0, date).getTime();

it("turns at midnight and after standby", () => {
  vi.setSystemTime(new Date(2027, 0, 1, 23, 59, 30));
  let renders = 0;
  const { result } = renderHook(() => { renders += 1; return useDayStart(); });
  expect(result.current).toBe(midnight(1));
  act(() => { vi.advanceTimersByTime(30_000); });
  expect(result.current).toBe(midnight(2));
  act(() => { vi.advanceTimersByTime(10 * 60_000); });
  expect(renders).toBe(2);

  // asleep: the clock moved on, no timer ran
  vi.setSystemTime(new Date(2027, 0, 4, 8));
  act(() => { window.dispatchEvent(new Event("focus")); });
  expect(result.current).toBe(midnight(4));
});
