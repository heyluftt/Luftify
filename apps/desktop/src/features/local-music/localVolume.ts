import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import { appLanguage } from "../../i18n";
import type { VolumeCurve } from "../../types/tauri";

const LEGACY_VOLUME_KEY = "luftify.localMusic.volume";
const VOLUME_KEY = "luftify.localMusic.volume.v2";
const DEFAULT_VOLUME = 0.02;
export const LOCAL_VOLUME_STEP = 0.001;

let restoreLocalVolume = true;
let legacyCurve: VolumeCurve = "linear";

export function configureLocalVolume(restoreOnStart: boolean, previousCurve: VolumeCurve): void {
  restoreLocalVolume = restoreOnStart;
  legacyCurve = previousCurve;
}

function readVolume(key: string): number | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null && raw.trim() && Number.isFinite(Number(raw))) return clamp(Number(raw));
  } catch {}
  return undefined;
}

function savedVolume(): number | undefined {
  const saved = readVolume(VOLUME_KEY);
  if (saved !== undefined) return saved;
  const legacy = readVolume(LEGACY_VOLUME_KEY);
  return legacy === undefined ? undefined : fromLegacyVolume(legacy);
}

function fromLegacyVolume(volume: number): number {
  const level = clamp(volume);
  return legacyCurve === "perceptual" ? level * level : level;
}

export function localVolumeGain(volume: number): number {
  return clamp(volume) ** 2;
}

export function localVolumeAdjustment(volume: number, stepPercent: number): number {
  return (volume <= 0.1 ? Math.min(stepPercent, 0.5) : stepPercent) / 100;
}

const percentage = {
  de: new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }),
  en: new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }),
};

export function localVolumePercent(volume: number): string {
  return percentage[appLanguage()].format(clamp(volume) * 100);
}

function clamp(volume: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0));
}

let pendingGain: number | undefined;
let gainRequest: Promise<void> | undefined;

export function flushLocalGain(): Promise<void> {
  gainRequest ??= (async () => {
    while (pendingGain !== undefined) {
      const gain = pendingGain;
      pendingGain = undefined;
      await invoke<void>("set_local_track_gain", { gain }).catch(() => undefined);
    }
  })().finally(() => {
    gainRequest = undefined;
    if (pendingGain !== undefined) void flushLocalGain();
  });
  return gainRequest;
}

function sendGain(gain: number) {
  pendingGain = localVolumeGain(gain);
  void flushLocalGain();
}

interface LocalVolume {
  volume: number;
  muted: boolean;
  initialized: boolean;
  lastAudibleVolume: number;
  initialize: (volume: number | undefined, muted: boolean) => void;
  set: (volume: number) => void;
  toggleMute: (remember: boolean) => void;
}

export const useLocalVolume = create<LocalVolume>((set, get) => ({
  volume: DEFAULT_VOLUME,
  lastAudibleVolume: DEFAULT_VOLUME,
  muted: false,
  initialized: false,
  initialize(spotifyVolume, spotifyMuted) {
    if (get().initialized) return;
    const saved = restoreLocalVolume ? savedVolume() : undefined;
    const volume = saved ?? (spotifyVolume === undefined ? DEFAULT_VOLUME : Math.min(DEFAULT_VOLUME, fromLegacyVolume(spotifyVolume)));
    const muted = saved === undefined && spotifyMuted;
    set({ volume, muted, initialized: true, lastAudibleVolume: volume || DEFAULT_VOLUME });
    sendGain(muted ? 0 : volume);
  },
  set(value) {
    const volume = clamp(value);
    set({ volume, muted: false, initialized: true, lastAudibleVolume: volume || get().lastAudibleVolume });
    try { localStorage.setItem(VOLUME_KEY, String(volume)); } catch {}
    sendGain(volume);
  },
  toggleMute(remember) {
    const { volume, muted, lastAudibleVolume } = get();
    if (muted || volume === 0) {
      get().set(remember ? lastAudibleVolume : DEFAULT_VOLUME);
    } else {
      set({ muted: true });
      sendGain(0);
    }
  },
}));
