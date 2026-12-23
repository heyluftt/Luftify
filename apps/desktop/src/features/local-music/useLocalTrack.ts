import { useEffect, useState } from "react";
import {
  getLocalTrackState,
  openLocalTrack,
  sendLocalTransport,
  useLocalPlayback,
  type LocalSnapshot,
} from "./localMusic";
import { flushLocalGain } from "./localVolume";

let trackCommands = Promise.resolve();

function queueTrackCommand(command: () => Promise<void>): Promise<void> {
  trackCommands = trackCommands.then(command).catch(() => undefined);
  return trackCommands;
}

export function useLocalTrack(selection: ReturnType<typeof useLocalPlayback.getState>["selection"]) {
  const [snapshot, setSnapshot] = useState<LocalSnapshot | null>(null);

  useEffect(() => {
    if (!selection) return;
    const { id, track } = selection;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const fail = () => {
      if (!cancelled) setSnapshot({ id, phase: "error", positionMs: 0, durationMs: 0 });
    };
    const refresh = async () => {
      try {
        const next = await getLocalTrackState();
        if (cancelled) return;
        if (next?.id === id) {
          setSnapshot(next);
          if (next.phase === "ended" && useLocalPlayback.getState().step(1)) return;
        }
        timer = setTimeout(() => void refresh(), 120);
      } catch {
        fail();
      }
    };
    void queueTrackCommand(async () => {
      if (cancelled) return;
      try {
        await flushLocalGain();
        if (cancelled) return;
        await openLocalTrack(id, track);
        if (!cancelled) void refresh();
      } catch {
        fail();
      }
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      void queueTrackCommand(() => sendLocalTransport(id, { type: "stop" }));
    };
  }, [selection]);

  return snapshot?.id === selection?.id ? snapshot : null;
}
