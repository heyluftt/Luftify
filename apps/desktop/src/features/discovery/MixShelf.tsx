import { useCallback, useState } from "react";
import { t } from "../../i18n";
import type { AutoMix } from "./autoMixes";
import { MixCard } from "./MixCard";
import { MixContextMenu, type MixMenuItem } from "./MixContextMenu";
import { MIX_LIMIT, useMixLibrary, type SavedMix } from "./mixLibrary";
import { autoMixTitle, mixAge, mixSummary, mixTitle } from "./mixPresentation";
import "../../styles/components/mix-shelf.css";

export function MixShelf({ mixes, kept, mixing, selected, canPlay, playback, onSelect, onKeep, onRemix, onHide, onRemove }: {
  mixes: AutoMix[];
  kept: SavedMix[];
  /** "" = a new one */
  mixing: string | undefined;
  selected: string | undefined;
  canPlay: boolean;
  playback: { mixId?: string; playing: boolean; play: (mix: SavedMix) => void; pause: () => void };
  onSelect: (id: string) => void;
  onKeep: (mix: AutoMix) => void;
  onRemix: (mix: AutoMix) => void;
  onHide: (mix: AutoMix) => void;
  onRemove: (mix: SavedMix) => void;
}) {
  const rename = useMixLibrary((store) => store.rename);
  const ready = useMixLibrary((store) => store.ready);
  const [menu, setMenu] = useState<{ items: MixMenuItem[]; x: number; y: number }>();
  const [editing, setEditing] = useState<string>();
  const close = useCallback(() => setMenu(undefined), []);
  const full = kept.length >= MIX_LIMIT;
  const busy = mixing !== undefined;
  const state = (mix: SavedMix) => ({
    selected: selected === mix.id,
    current: playback.mixId === mix.id,
    playing: playback.playing,
    mixing: mixing === mix.id,
    canPlay,
  });
  const common = (mix: SavedMix) => ({
    mix, state: state(mix),
    onSelect: () => onSelect(mix.id), onPlay: () => playback.play(mix), onPause: playback.pause,
  });
  return <div className="mix-shelf" aria-busy={busy}>
    {mixes.map((mix) => <MixCard key={mix.id} {...common(mix)} kind={mix.kind}
      title={autoMixTitle(mix)}
      detail={mix.kind === "all" ? t("discovery.allHint") : mix.kind === "new" ? t("discovery.newHint") : mixSummary(mix)}
      keep={{ pressed: false, disabled: !ready || full, hint: t(full ? "discovery.pinFull" : "discovery.pinHint"), toggle: () => onKeep(mix) }}
      onMenu={(x, y) => setMenu({ x, y, items: [
        { label: t("discovery.pin"), disabled: !ready || full, onSelect: () => onKeep(mix) },
        { label: t("discovery.remix"), disabled: busy, onSelect: () => onRemix(mix) },
        ...(mix.kind === "direction" ? [{ label: t("discovery.hideDirection"), danger: true, onSelect: () => onHide(mix) }] : []),
      ] })} />)}
    {mixing === "" && <div className="mix-card mix-card-skeleton" aria-hidden="true">
      <span className="mix-card-cover"><span className="mix-cover-grid" /></span>
      <span className="mix-card-copy"><small /><strong /><span /></span>
    </div>}
    {kept.map((mix) => <MixCard key={mix.id} {...common(mix)} kind="kept"
      title={mixTitle(mix)} detail={`${t("discovery.count", { count: mix.picks.length })} · ${mixAge(mix)}`}
      editing={ready && editing === mix.id}
      onFinishRename={(name) => { if (name) rename(mix.id, name); setEditing(undefined); }}
      keep={{ pressed: true, disabled: !ready, hint: t("discovery.removeMix"), toggle: () => onRemove(mix) }}
      onMenu={(x, y) => setMenu({ x, y, items: [
        { label: t("discovery.rename"), disabled: !ready, onSelect: () => setEditing(mix.id) },
        { label: t("discovery.removeMix"), disabled: !ready, danger: true, onSelect: () => onRemove(mix) },
      ] })} />)}
    {menu && <MixContextMenu key={`${menu.x}:${menu.y}`} x={menu.x} y={menu.y} items={menu.items} onClose={close} />}
  </div>;
}
