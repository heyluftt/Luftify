import { MoreHorizontal, Pause, Pin, Play } from "lucide-react";
import { AlbumArt } from "../../components/AlbumArt";
import { t } from "../../i18n";
import { MixCardCopy } from "./MixCardCopy";
import type { LaneKind } from "./mixLanes";
import type { SavedMix } from "./mixLibrary";

export function MixCard({ mix, kind, title, detail, state, keep, editing = false, onSelect, onFinishRename, onPlay, onPause, onMenu }: {
  mix: SavedMix;
  kind: LaneKind | "kept";
  title: string;
  detail: string;
  state: { selected: boolean; current: boolean; playing: boolean; mixing: boolean; canPlay: boolean };
  keep: { pressed: boolean; disabled: boolean; hint: string; toggle: () => void };
  editing?: boolean;
  onSelect: () => void;
  onFinishRename?: (name?: string) => void;
  onPlay: () => void;
  onPause: () => void;
  onMenu: (x: number, y: number) => void;
}) {
  const pause = state.current && state.playing;
  return <article className="mix-card" data-kind={kind}
    data-selected={state.selected || undefined} data-current={state.current || undefined}
    data-mixing={state.mixing || undefined}
    onContextMenu={(event) => {
      event.preventDefault(); event.stopPropagation();
      onMenu(event.clientX, event.clientY);
    }}
    onKeyDown={(event) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
        event.preventDefault();
        const bounds = event.currentTarget.getBoundingClientRect();
        onMenu(bounds.left + 16, bounds.top + 16);
      }
    }}>
    <div className="mix-card-cover">
      <span className="mix-cover-grid" aria-hidden="true">{covers(mix).map(({ track }) =>
        <AlbumArt key={track.uri} size="small" title={track.title} image={track.coverUri} />)}</span>
      <button type="button" className="mix-card-play" disabled={!state.canPlay}
        aria-label={t(pause ? "discovery.pauseMix" : "discovery.playMix", { title })}
        title={pause ? t("discovery.pause") : t("discovery.queueHint")}
        onClick={pause ? onPause : onPlay}>
        {pause ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
      </button>
    </div>
    <MixCardCopy title={title} detail={state.mixing ? t("discovery.remixing") : detail} selected={state.selected}
      editing={editing} onSelect={onSelect} onFinish={onFinishRename ?? (() => undefined)} />
    <div className="mix-card-tools">
      <button type="button" className="mix-card-icon mix-card-pin" aria-pressed={keep.pressed}
        disabled={keep.disabled} aria-label={t(keep.pressed ? "discovery.removeMix" : "discovery.pin")} title={keep.hint}
        onClick={keep.toggle}><Pin size={15} fill={keep.pressed ? "currentColor" : "none"} /></button>
      <button type="button" className="mix-card-icon" aria-haspopup="menu"
        aria-label={t("discovery.moreActions", { title })} title={t("discovery.moreActionsShort")}
        onClick={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          onMenu(bounds.right - 208, bounds.bottom + 6);
        }}><MoreHorizontal size={16} /></button>
    </div>
  </article>;
}

function covers(mix: SavedMix) {
  const seen = new Set<string>();
  return mix.picks.filter(({ track }) => track.coverUri && !seen.has(track.coverUri) && seen.add(track.coverUri)).slice(0, 4);
}
