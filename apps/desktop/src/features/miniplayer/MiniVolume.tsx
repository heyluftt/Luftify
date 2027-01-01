import { Volume1, Volume2, VolumeX } from "lucide-react";
import type { CSSProperties } from "react";
import { t } from "../../i18n";
import type { MiniVolumeControl } from "./useMiniVolume";

export function VolumeGlyph({ value, size = 15 }: { value: number; size?: number }) {
  const Icon = value <= 0 ? VolumeX : value < .5 ? Volume1 : Volume2;
  return <Icon size={size} aria-hidden="true" />;
}

export function MiniVolume({ volume }: { volume: MiniVolumeControl }) {
  const percent = Math.round(volume.value * 100);
  const mute = t(volume.value > 0 ? "player.mute" : "player.unmute");
  return (
    <div className="mini-volume" onPointerMove={volume.keepOpen}>
      <button type="button" aria-label={mute} title={mute} onClick={volume.toggleMute}><VolumeGlyph value={volume.value} /></button>
      <input
        className="mini-range"
        type="range"
        min={0}
        max={1}
        step={.01}
        disabled={!volume.connected}
        aria-label={t("miniplayer.volume")}
        aria-valuetext={`${percent}%`}
        value={volume.value}
        style={{ "--fill": `${volume.value * 100}%` } as CSSProperties}
        onPointerDown={volume.begin}
        onChange={(event) => volume.change(Number(event.currentTarget.value))}
        onPointerUp={volume.commit}
        onPointerCancel={volume.cancel}
        onLostPointerCapture={volume.cancel}
        onBlur={volume.cancel}
      />
      <output>{percent}</output>
    </div>
  );
}
