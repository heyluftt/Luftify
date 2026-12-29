import {
  Activity, AudioLines, Blocks, ChartColumn, Disc3, FastForward, Gift, Heart, HeartOff, House, Library, Link,
  ListMusic, MicVocal, Music2, Palette, Pause, PictureInPicture2, Play, Quote, Radio, Repeat, Repeat1,
  Search, Settings, Shuffle, SkipBack, SkipForward, SlidersVertical, Users, Volume2, VolumeX,
  type LucideIcon,
} from "lucide-react";
import type { MouseEvent } from "react";
import { AlbumArt } from "../../components/AlbumArt";
import { t } from "../../i18n";
import { formatTime } from "../playback/formatTime";
import type { PaletteIconName, PaletteItem } from "./paletteTypes";
import { isMedia } from "./paletteTypes";

const ICONS: Record<PaletteIconName, LucideIcon> = {
  search: Search, play: Play, pause: Pause, next: SkipForward, previous: SkipBack, heart: Heart,
  "heart-off": HeartOff, shuffle: Shuffle, repeat: Repeat, "repeat-one": Repeat1, queue: ListMusic,
  album: Disc3, artist: MicVocal, playlist: ListMusic, home: House, library: Library, lyrics: Quote,
  insights: ChartColumn, recaps: Gift, listen: Users, settings: Settings, modules: Blocks, diagnostics: Activity,
  theme: Palette, volume: Volume2, mute: VolumeX, seek: FastForward, equalizer: SlidersVertical,
  room: AudioLines, miniplayer: PictureInPicture2, link: Link, track: Music2, liked: Heart, context: Radio,
};

export function PaletteRow({ item, active, onHover, onRun }: {
  item: PaletteItem;
  active: boolean;
  onHover: (event: MouseEvent) => void;
  onRun: (event: MouseEvent) => void;
}) {
  const Icon = ICONS[item.icon];
  const media = isMedia(item);
  const song = item.group === "songs" && isMedia(item) && item.action.media.kind === "track" ? item.action.media.track : undefined;
  const detail = song ? song.creators.map((creator) => creator.name).join(", ") : item.subtitle;
  const round = item.icon === "artist" && media;
  return (
    <button
      type="button"
      role="option"
      id={`palette-option-${item.id}`}
      aria-selected={active}
      disabled={item.disabled}
      className={[
        "command-palette-row",
        active ? "is-active" : "",
        item.active ? "is-on" : "",
        media ? "is-media" : "",
      ].filter(Boolean).join(" ")}
      onMouseMove={onHover}
      onClick={onRun}
    >
      <span className={`command-palette-row-icon${round ? " is-round" : ""}${item.icon === "liked" ? " is-liked" : ""}`} aria-hidden="true">
        {media && item.icon !== "liked"
          ? <AlbumArt title={item.label} size="tiny" image={item.cover} />
          : <Icon size={15} fill={item.icon === "liked" ? "currentColor" : "none"} />}
      </span>
      <span className="command-palette-row-copy">
        <strong>{item.label}</strong>
        {detail && <small>{detail}</small>}
      </span>
      {song?.durationMs ? <span className="command-palette-row-time">{formatTime(song.durationMs)}</span> : null}
      {item.hint
        ? <kbd className="command-palette-row-key">{item.hint}</kbd>
        : item.active && <span className="command-palette-row-dot" aria-hidden="true" />}
    </button>
  );
}
