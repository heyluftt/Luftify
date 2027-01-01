import { activeLyricIndex, isLyricsInterlude } from "../lyrics/lyricsTimeline";
import { useLyricsQuery } from "../lyrics/useLyricsQuery";
import { isPlaybackClockLive, resolvePlaybackDurationMs } from "../playback/playbackClock";
import { usePlayback } from "../playback/usePlayback";
import { usePlaybackClock } from "../playback/usePlaybackClock";

/** The line being sung, nothing while there is none. */
export function MiniLyric() {
  const { playback, connected, seek } = usePlayback();
  const item = playback?.currentItem;
  const durationMs = resolvePlaybackDurationMs(playback?.durationMs, item?.durationMs);
  const { lyrics } = useLyricsQuery(item, playback?.durationMs);
  const { positionMs } = usePlaybackClock({
    positionMs: playback?.positionMs ?? 0,
    durationMs,
    repeatMode: playback?.repeatMode ?? "off",
    playing: Boolean(playback?.isPlaying && item),
    suspended: seek.status.phase !== "idle" || !connected || !isPlaybackClockLive(playback?.clockReady),
    ...(item?.uri ? { trackKey: item.uri } : {}),
    resolutionMs: 200,
  });
  const lines = lyrics.data?.lines;
  if (!lines) return null;
  const index = activeLyricIndex(lines, positionMs);
  const text = lines[index]?.text.trim();
  if (!text || isLyricsInterlude(text)) return null;
  return <p className="mini-lyric" key={index}>{text}</p>;
}
