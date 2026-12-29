import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useStarting } from "../src/layouts/useStarting";

const root = document.documentElement;
afterEach(() => root.removeAttribute("data-start"));

it("follows the start mark on the document", async () => {
  const { result } = renderHook(() => useStarting());
  expect(result.current).toBe(false);
  await act(async () => root.setAttribute("data-start", ""));
  expect(result.current).toBe(true);
  await act(async () => root.removeAttribute("data-start"));
  expect(result.current).toBe(false);
});
