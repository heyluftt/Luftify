import type { LocalPlaybackInfo } from "../../services/desktopApi";
import { desktopApi } from "../../services/desktopApi";
import { useRoomTransport } from "../listen-together/roomTransport";
import { playbackCommands } from "../playback/playbackCommands";
import { usePlaybackConnected, usePlaybackSelect } from "../playback/usePlayback";
import { useLocalMirror } from "./useLocalMirror";

type Step = "playPause" | "previous" | "next";

export interface MiniSource {
  kind: "local" | "room" | "spotify";
  local: (LocalPlaybackInfo & { receivedAt: number }) | null;
  songKey: string;
  title: string | undefined;
  artists: string;
  cover: string | undefined;
  playing: boolean;
  can: Record<Step, boolean> & { seek: boolean };
  act: (step: Step) => void;
}

/** Whatever plays right now: a local file, the room or Spotify. */
export function useMiniSource(): MiniSource {
  const local = useLocalMirror();
  const room = useRoomTransport();
  const connected = usePlaybackConnected();
  const { item, isPlaying } = usePlaybackSelect((playback) => ({
    item: playback?.currentItem,
    isPlaying: Boolean(playback?.isPlaying),
  }));

  if (local) {
    return {
      kind: "local",
      local,
      songKey: `${local.folder}/${local.title}`,
      title: local.title,
      artists: local.folder,
      cover: undefined,
      playing: local.playing,
      can: { playPause: true, previous: local.canPrevious, next: local.canNext, seek: local.durationMs > 0 },
      act: (type) => void desktopApi.sendLocalAction({ type }).catch(() => undefined),
    };
  }
  const steer = Boolean(item) && (room.inRoom ? room.canControl : connected);
  return {
    kind: room.inRoom ? "room" : "spotify",
    local: null,
    songKey: item?.uri ?? "",
    title: item?.title,
    artists: item?.creators.map((creator) => creator.name).join(", ") ?? "",
    cover: item?.coverUri,
    playing: isPlaying,
    can: { playPause: steer, previous: steer, next: room.inRoom ? room.canSkip : steer, seek: steer },
    act: (step) => playbackCommands.send({ command: step === "playPause" ? (isPlaying ? "pause" : "play") : step }),
  };
}
