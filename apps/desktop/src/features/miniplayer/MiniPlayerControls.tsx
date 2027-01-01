import { Heart, ListMusic, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from "lucide-react";
import { t } from "../../i18n";
import { nextRepeatMode } from "../../stores/playerStore";
import { usePlayback } from "../playback/usePlayback";
import { useOptionalCapability } from "../spotify/useEngineCapability";
import { MiniVolume, VolumeGlyph } from "./MiniVolume";
import type { MiniSource } from "./useMiniSource";
import type { MiniVolumeControl } from "./useMiniVolume";

export function MiniPlayerControls({
  source,
  volume,
  listOpen,
  onList,
}: {
  source: MiniSource;
  volume: MiniVolumeControl;
  listOpen: boolean;
  onList: () => void;
}) {
  const { playback, command, connected, pending } = usePlayback();
  const like = useOptionalCapability("player.like");
  const ownQueue = source.kind === "spotify";
  const repeatMode = playback?.repeatMode ?? "off";
  const repeatLabel = t(repeatMode === "one" ? "player.repeatOne" : repeatMode === "all" ? "player.repeatAll" : "player.repeatOff");
  const shuffled = Boolean(playback?.shuffleEnabled);
  const shuffleLabel = t(shuffled ? "player.shuffleOn" : "player.shuffleOff");
  const playLabel = t(source.playing ? "player.pause" : "player.play");
  const saved = Boolean(playback?.isSaved);
  const likeLabel = t(saved ? "player.unlike" : "player.like");

  if (volume.open) return <div className="mini-controls is-volume"><MiniVolume volume={volume} /></div>;

  return (
    <div className="mini-controls">
      <div className="mini-transport">
        {ownQueue && (
          <button type="button" className={shuffled ? "mini-mode active" : "mini-mode"} disabled={!connected || pending.shuffle !== null} aria-pressed={shuffled} aria-label={shuffleLabel} title={shuffleLabel} onClick={() => command({ command: "setShuffle", enabled: !shuffled })}><Shuffle size={14} /></button>
        )}
        <button type="button" disabled={!source.can.previous} aria-label={t("player.previous")} title={t("player.previous")} onClick={() => source.act("previous")}><SkipBack size={17} fill="currentColor" /></button>
        <button type="button" className="mini-play" disabled={!source.can.playPause} aria-label={playLabel} title={playLabel} onClick={() => source.act("playPause")}>
          {source.playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
        <button type="button" disabled={!source.can.next} aria-label={t("player.next")} title={t("player.next")} onClick={() => source.act("next")}><SkipForward size={17} fill="currentColor" /></button>
        {ownQueue && (
          <button type="button" className={repeatMode !== "off" ? "mini-mode active" : "mini-mode"} disabled={!connected || pending.repeat !== null} aria-label={repeatLabel} title={repeatLabel} onClick={() => command({ command: "setRepeat", repeatMode: nextRepeatMode(repeatMode) })}>{repeatMode === "one" ? <Repeat1 size={14} /> : <Repeat size={14} />}</button>
        )}
      </div>
      <div className="mini-extras">
        {source.kind !== "local" && like.show && playback?.currentItem && (
          <button type="button" className={saved ? "active" : ""} disabled={!connected || !like.enabled} aria-pressed={saved} aria-label={likeLabel} title={likeLabel} onClick={() => command({ command: "toggleLike" })}><Heart size={15} fill={saved ? "currentColor" : "none"} /></button>
        )}
        <button type="button" disabled={!volume.connected} aria-label={t("miniplayer.volume")} title={t("miniplayer.volume")} onClick={volume.keepOpen}><VolumeGlyph value={volume.value} /></button>
        {ownQueue && (
          <button type="button" className={listOpen ? "active" : ""} aria-expanded={listOpen} aria-label={t("miniplayer.queue")} title={t("miniplayer.queue")} onClick={onList}><ListMusic size={15} /></button>
        )}
      </div>
    </div>
  );
}
