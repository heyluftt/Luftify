import { useEffect, useState } from "react";
import type { FriendPresence } from "../friendsTypes";

export function positionNow(presence: FriendPresence, now: number): number | null {
  const duration = presence.track?.durationMs;
  if (!duration || presence.positionMs == null || presence.positionAtMs == null) return null;
  const moved = presence.isPlaying ? Math.max(0, now - presence.positionAtMs) : 0;
  return Math.min(duration, Math.max(0, presence.positionMs + moved));
}

export function useSecondTick(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  return now;
}
