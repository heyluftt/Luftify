import { usePlayerStore } from "../../stores/playerStore";
import { playbackCommands } from "./playbackCommands";

export type TrayPlayerAction = "playPause" | "play" | "pause" | "previous" | "next" | { seek: number };

export function dispatchTrayPlayerAction(action: TrayPlayerAction): void {
  const state = usePlayerStore.getState();
  if (state.connection !== "online") return;
  if (typeof action === "object") {
    playbackCommands.beginSeek();
    playbackCommands.previewSeek(action.seek);
    playbackCommands.commitSeek();
  } else if (action === "playPause") {
    playbackCommands.send({ command: state.playback?.isPlaying ? "pause" : "play" });
  } else {
    playbackCommands.send({ command: action });
  }
}
