import { Heart } from "lucide-react";
import type { MouseEvent } from "react";
import { AlbumArt } from "../../components/AlbumArt";
import type { PaletteItem } from "./paletteTypes";

export function PaletteTile({ item, active, onHover, onRun }: {
  item: PaletteItem;
  active: boolean;
  onHover: (event: MouseEvent) => void;
  onRun: (event: MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      role="option"
      id={`palette-option-${item.id}`}
      aria-selected={active}
      disabled={item.disabled}
      className={["command-palette-tile", active && "is-active", item.icon === "artist" && "is-round"].filter(Boolean).join(" ")}
      onMouseMove={onHover}
      onClick={onRun}
    >
      {item.icon === "liked"
        ? <span className="command-palette-tile-liked" aria-hidden="true"><Heart size={30} fill="currentColor" /></span>
        : <AlbumArt title={item.label} size="medium" image={item.cover} />}
      <strong>{item.label}</strong>
      {item.subtitle && <small>{item.subtitle}</small>}
    </button>
  );
}
