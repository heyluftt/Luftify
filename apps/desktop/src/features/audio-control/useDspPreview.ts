import { useEffect, useRef, type RefObject } from "react";
import { desktopApi } from "../../services/desktopApi";
import type { AudioControlSettings } from "../../types/tauri";
import { effectiveDsp } from "./audioControl";

const PREVIEW_INTERVAL_MS = 45;

export function useDspPreview({ settings, draft, bypassed, ready }: {
  settings: AudioControlSettings;
  draft: RefObject<AudioControlSettings>;
  bypassed: boolean;
  ready: boolean;
}) {
  const next = useRef(settings.dsp);
  const timer = useRef<number | null>(null);
  const sentAt = useRef(0);
  const bypassedNow = useRef(bypassed);

  useEffect(() => {
    bypassedNow.current = bypassed;
    if (!ready) return;
    next.current = effectiveDsp(bypassed ? { ...settings, enabled: false } : settings);
    if (timer.current !== null) return;
    timer.current = window.setTimeout(() => {
      timer.current = null;
      sentAt.current = performance.now();
      void desktopApi.previewDspSettings(next.current);
    }, Math.max(0, PREVIEW_INTERVAL_MS - (performance.now() - sentAt.current)));
  }, [bypassed, ready, settings.dsp, settings.enabled]);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    if (bypassedNow.current) void desktopApi.previewDspSettings(effectiveDsp(draft.current));
  }, []);
}
