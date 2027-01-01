import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAnalyticsRangeRequest } from "../src/features/analytics/analyticsRanges";
import { InsightsPeriod } from "../src/features/analytics/insights/InsightsPeriod";

beforeEach(() => { vi.useFakeTimers({ now: new Date(2027, 0, 1, 10), toFake: ["Date"] }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

function Months() {
  const [start, setStart] = useState<number>();
  return <InsightsPeriod rangeKey="thisMonth" start={start} onStart={setStart} firstDay={new Date(2026, 10, 20).getTime()}
    request={createAnalyticsRangeRequest("thisMonth", new Date(), 10, start)} />;
}

it("walks from the running month to the first one and back to now", () => {
  render(<Months />);
  const earlier = screen.getByRole("button", { name: "Zeitraum davor" });
  const later = screen.getByRole("button", { name: "Zeitraum danach" });
  expect(screen.getByText("1. Januar 2027")).toBeVisible();
  expect(later).toBeDisabled();
  fireEvent.click(earlier);
  expect(screen.getByText("Dezember 2026")).toBeVisible();
  fireEvent.click(earlier);
  expect(screen.getByText("November 2026")).toBeVisible();
  expect(earlier).toBeDisabled();
  fireEvent.click(later);
  fireEvent.click(later);
  expect(screen.getByText("1. Januar 2027")).toBeVisible();
  expect(later).toBeDisabled();
});
