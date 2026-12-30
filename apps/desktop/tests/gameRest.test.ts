import { afterEach, describe, expect, it } from "vitest";
import { chosenMotion, prefersLessMotion, useMotionChoice } from "../src/features/motion/motionLevel";

const root = document.documentElement;

describe("rest during games", () => {
  afterEach(() => { useMotionChoice.getState().setGame("none"); useMotionChoice.getState().setQuietGames(false); useMotionChoice.getState().set("system"); });

  it("stills decoration and gives the chosen level back afterwards", () => {
    useMotionChoice.getState().set("full");
    useMotionChoice.getState().setGame("covering");
    expect([root.dataset.motion, prefersLessMotion(), chosenMotion()]).toEqual(["off", true, "full"]);
    useMotionChoice.getState().set("subtle");
    expect(root.dataset.motion).toBe("off");
    useMotionChoice.getState().setGame("none");
    expect([root.dataset.motion, prefersLessMotion()]).toEqual(["subtle", false]);
  });

  it("keeps moving beside a game unless the user wants quiet", () => {
    useMotionChoice.getState().set("full");
    useMotionChoice.getState().setGame("elsewhere");
    expect(prefersLessMotion()).toBe(false);
    useMotionChoice.getState().setQuietGames(true);
    expect([root.dataset.motion, prefersLessMotion()]).toEqual(["off", true]);
    useMotionChoice.getState().setQuietGames(false);
    expect([root.dataset.motion, prefersLessMotion()]).toEqual(["full", false]);
  });
});
