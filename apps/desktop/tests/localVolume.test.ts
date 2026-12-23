import { beforeEach, describe, expect, it, vi } from "vitest";
import { configureLocalVolume, flushLocalGain, localVolumeAdjustment, localVolumeGain, useLocalVolume } from "../src/features/local-music/localVolume";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

describe("quiet local volume", () => {
  beforeEach(() => {
    localStorage.clear();
    configureLocalVolume(true, "linear");
    useLocalVolume.setState({ initialized: false, volume: 0.02, muted: false, lastAudibleVolume: 0.02 });
    invoke.mockClear();
  });

  it("makes one percent quiet, keeps zero silent and preserves full volume", () => {
    expect(localVolumeGain(0)).toBe(0);
    expect(localVolumeGain(0.001)).toBeCloseTo(0.000001, 10);
    expect(localVolumeGain(0.01)).toBeCloseTo(0.0001, 10);
    expect(localVolumeGain(1)).toBe(1);
    expect(localVolumeAdjustment(0.01, 5)).toBe(0.005);
    expect(localVolumeAdjustment(0.45, 5)).toBe(0.05);
  });

  it("restores the displayed value from the former perceptual curve at the new gain", async () => {
    configureLocalVolume(true, "perceptual");
    localStorage.setItem("luftify.localMusic.volume", "0.1");
    useLocalVolume.getState().initialize(1, false);
    await flushLocalGain();
    expect(useLocalVolume.getState().volume).toBeCloseTo(0.01, 10);
    expect(invoke).toHaveBeenLastCalledWith("set_local_track_gain", { gain: expect.closeTo(0.0001, 10) });
  });

  it("starts quietly and remembers a fractional level across mute and restore", async () => {
    useLocalVolume.getState().initialize(1, false);
    await flushLocalGain();
    expect(useLocalVolume.getState().volume).toBe(0.02);
    useLocalVolume.getState().set(0.003);
    await flushLocalGain();
    useLocalVolume.getState().toggleMute(true);
    await flushLocalGain();
    expect(invoke).toHaveBeenLastCalledWith("set_local_track_gain", { gain: 0 });
    useLocalVolume.getState().toggleMute(true);
    await flushLocalGain();
    expect(invoke).toHaveBeenLastCalledWith("set_local_track_gain", { gain: expect.closeTo(0.000009, 10) });
    expect(localStorage.getItem("luftify.localMusic.volume.v2")).toBe("0.003");
  });
});
