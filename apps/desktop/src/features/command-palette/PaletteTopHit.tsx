import { ArrowUpRight, Heart, ListPlus, Play } from "lucide-react";
import type { MouseEvent } from "react";
import { AlbumArt } from "../../components/AlbumArt";
import { useCoverTint } from "../theme/useCoverTint";
import { paletteActions } from "./paletteActions";
import type { PaletteItem } from "./paletteTypes";
import type { PaletteRunMode } from "./usePaletteRunner";

export function PaletteTopHit({ item, active, onHover, onRun, onAction }: {
  item: PaletteItem;
  active: boolean;
  onHover: (event: MouseEvent) => void;
  onRun: (event: MouseEvent) => void;
  onAction: (mode: PaletteRunMode) => void;
}) {
  const tint = useCoverTint(item.cover);
  const actions = paletteActions(item);
  return (
    <div className={["command-palette-top", active && "is-active", item.icon === "artist" && "is-round"].filter(Boolean).join(" ")} style={tint} onMouseMove={onHover}>
      <button
        type="button"
        role="option"
        id={`palette-option-${item.id}`}
        aria-selected={active}
        aria-label={[item.label, item.subtitle].filter(Boolean).join(", ")}
        disabled={item.disabled}
        className="command-palette-top-open"
        onClick={onRun}
      />
      {item.icon === "liked"
        ? <span className="command-palette-tile-liked" aria-hidden="true"><Heart size={32} fill="currentColor" /></span>
        : <AlbumArt title={item.label} image={item.cover} size="large" priority />}
      <div className="command-palette-top-copy">
        <strong title={item.label} data-long={item.label.length > 22 || undefined}>{item.label}</strong>
        {item.subtitle && <small>{item.subtitle}</small>}
        <div className="command-palette-top-actions">
          {actions.map(({ mode, icon, label }, index) => (
            <button key={mode} type="button" tabIndex={-1} className={index === 0 ? "is-main" : undefined} onClick={() => onAction(mode)}>
              {icon === "play" ? <Play size={14} fill="currentColor" aria-hidden="true" />
                : icon === "open" ? <ArrowUpRight size={15} aria-hidden="true" />
                : <ListPlus size={15} aria-hidden="true" />}
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
