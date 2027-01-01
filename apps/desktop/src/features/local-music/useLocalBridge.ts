import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";
import { desktopApi, type LocalPlaybackAction } from "../../services/desktopApi";
import { sendLocalTransport, useLocalPlayback, type LocalSnapshot } from "./localMusic";
import { localReport, reportIsDue, type SentReport } from "./localReport";
import { useLocalVolume } from "./localVolume";

export function useLocalBridge(
  selection: ReturnType<typeof useLocalPlayback.getState>["selection"],
  snapshot: LocalSnapshot | null,
  toggle: () => void,
): void {
  const volume = useLocalVolume((state) => state.muted ? 0 : state.volume);
  const sent = useRef<SentReport>(undefined);
  const toggleRef = useRef(toggle);

  useEffect(() => {
    toggleRef.current = toggle;
    const info = localReport(selection, snapshot, volume);
    const now = Date.now();
    if (!reportIsDue(sent.current, info, selection?.id, now)) return;
    sent.current = { info, id: selection?.id, at: now };
    void desktopApi.reportLocalPlayback(info).catch(() => undefined);
  });

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void listen<LocalPlaybackAction>("local-playback://action", ({ payload }) => {
      const { selection: current, step } = useLocalPlayback.getState();
      if (!current) return;
      switch (payload.type) {
        case "playPause": toggleRef.current(); break;
        case "previous": step(-1); break;
        case "next": step(1); break;
        case "seek":
          void sendLocalTransport(current.id, { type: "seek", milliseconds: Math.round(payload.milliseconds) }).catch(() => undefined);
          break;
        case "volume": useLocalVolume.getState().set(payload.value); break;
      }
    }).then((dispose) => { if (disposed) dispose(); else unlisten = dispose; }, () => undefined);
    return () => { disposed = true; unlisten?.(); };
  }, []);
}
