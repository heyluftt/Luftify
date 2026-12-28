import { afterEach, describe, expect, it } from "vitest";
import { chosenMotion, prefersLessMotion, useMotionChoice } from "../src/features/motion/motionLevel";

const root = document.documentElement;

describe("rest during games", () => {
  afterEach(() => { useMotionChoice.getState().rest(false); useMotionChoice.getState().set("system"); });

  it("stills decoration and gives the chosen level back afterwards", () => {
    useMotionChoice.getState().set("full");
    useMotionChoice.getState().rest(true);
    expect([root.dataset.motion, prefersLessMotion(), chosenMotion()]).toEqual(["off", true, "full"]);
    useMotionChoice.getState().set("subtle");
    expect(root.dataset.motion).toBe("off");
    useMotionChoice.getState().rest(false);
    expect([root.dataset.motion, prefersLessMotion()]).toEqual(["subtle", false]);
  });
});
