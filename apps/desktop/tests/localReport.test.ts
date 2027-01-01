import { expect, it } from "vitest";
import type { LocalSnapshot, LocalTrack } from "../src/features/local-music/localMusic";
import { localReport, reportIsDue } from "../src/features/local-music/localReport";

const track = { root: "C:\\Musik", relativePath: "a.mp3", name: "a", folder: "", format: "mp3" } satisfies LocalTrack;
const selection = { id: "1", tracks: [track, track], index: 0, track };
const at = (positionMs: number, phase: LocalSnapshot["phase"] = "playing") =>
  localReport(selection, { id: "1", phase, positionMs, durationMs: 200_000 }, 0.5)!;

it("reports changes at once and the running position only now and then", () => {
  const sent = { info: at(10_000), id: "1", at: 0 };
  expect(reportIsDue(undefined, null, undefined, 0)).toBe(true);
  expect(reportIsDue({ info: null, id: undefined, at: 0 }, null, undefined, 9_000)).toBe(false);
  expect(reportIsDue(sent, at(12_000), "1", 2_000)).toBe(false);
  expect(reportIsDue(sent, at(15_000), "1", 5_000)).toBe(true);
  expect(reportIsDue(sent, at(60_000), "1", 200)).toBe(true);
  expect(reportIsDue(sent, at(10_100, "paused"), "1", 200)).toBe(true);
  expect(reportIsDue(sent, at(10_100), "2", 200)).toBe(true);
  expect(reportIsDue(sent, null, undefined, 200)).toBe(true);
});

it("counts a song that is still loading as playing", () => {
  expect(localReport(selection, null, 0.5)).toMatchObject({ playing: true, positionMs: 0, canPrevious: false, canNext: true });
  expect(at(0, "error").playing).toBe(false);
});
