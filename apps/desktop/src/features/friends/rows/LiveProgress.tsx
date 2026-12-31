import { formatTime } from "../../playback/formatTime";
import type { FriendPresence } from "../friendsTypes";
import { positionNow, useSecondTick } from "./songPosition";

export function LiveProgress({ presence, times = false }: { presence: FriendPresence; times?: boolean }) {
  const now = useSecondTick(presence.isPlaying);
  const position = positionNow(presence, now);
  const duration = presence.track?.durationMs;
  if (position === null || !duration) return null;
  const bar = <i className="live-progress" aria-hidden="true"><b style={{ transform: `translateX(${(position / duration - 1) * 100}%)` }} /></i>;
  if (!times) return bar;
  return <span className="live-progress-row"><time>{formatTime(position)}</time>{bar}<time>{formatTime(duration)}</time></span>;
}
