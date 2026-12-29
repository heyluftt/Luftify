import type { MediaItem } from "@luft/protocol-types";
import { Shuffle } from "lucide-react";
import { t } from "../../i18n";
import { useRoomSelectionIntent } from "../listen-together/roomSelectionIntent";
import { usePlaybackActions } from "../playback/usePlayback";

export function ShuffleButton({ uri, name, tracks }: { uri: string; name: string; tracks: MediaItem[] }) {
  const { command, playContext } = usePlaybackActions();
  const inRoom = useRoomSelectionIntent() !== "none";
  const playable = tracks.filter((track) => track.playable !== false);
  if (inRoom || playable.length < 2) return null;

  const shuffle = () => {
    command({ command: "setShuffle", enabled: true });
    const first = playable[Math.floor(Math.random() * playable.length)]!;
    playContext(uri, first.uri, tracks);
  };
  return (
    <button type="button" className="hero-side-button" aria-label={t("entity.shuffleName", { name })} title={t("entity.shuffle")} onClick={shuffle}>
      <Shuffle size={19} aria-hidden="true" />
    </button>
  );
}
