import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { desktopApi, type LocalPlaybackInfo } from "../../services/desktopApi";

export type LocalMirror = LocalPlaybackInfo & { receivedAt: number };

export function useLocalMirror(): LocalMirror | null {
  const [mirror, setMirror] = useState<LocalMirror | null>(null);
  useEffect(() => {
    let disposed = false;
    let heard = false;
    let unlisten: (() => void) | undefined;
    const receive = (playback: LocalPlaybackInfo | null) => {
      setMirror(playback && { ...playback, receivedAt: Date.now() });
    };
    void (async () => {
      const dispose = await listen<LocalPlaybackInfo | null>("local-playback://changed", ({ payload }) => {
        heard = true;
        receive(payload);
      });
      if (disposed) return dispose();
      unlisten = dispose;
      const playback = await desktopApi.localPlayback();
      if (!disposed && !heard) receive(playback);
    })().catch(() => undefined);
    return () => { disposed = true; unlisten?.(); };
  }, []);
  return mirror;
}
