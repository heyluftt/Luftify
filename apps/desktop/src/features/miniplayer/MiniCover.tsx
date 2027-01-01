import { useEffect, useState } from "react";
import { AlbumArt } from "../../components/AlbumArt";
import type { CoverSize } from "../../components/coverSizing";
import { SoftCover } from "../../components/SoftCover";

const FADE_MS = 600;

type Layer = { key: string; title: string; image: string | undefined };

/** The cover with its glow behind the card. The old one stays underneath until the new one is in. */
export function MiniCover({ songKey, title, image, size }: { songKey: string; title: string; image: string | undefined; size: CoverSize }) {
  const layers = useLayers({ key: `${songKey}|${image ?? ""}`, title, image });
  return (
    <>
      <div className="mini-glow" aria-hidden="true">
        {layers.map((layer) => layer.image && <SoftCover key={layer.key} image={layer.image} />)}
      </div>
      <div className="mini-cover" aria-hidden="true">
        {layers.map((layer) => (
          <div className="mini-cover-layer" key={layer.key}>
            <AlbumArt title={layer.title} size={size} image={layer.image} priority />
          </div>
        ))}
      </div>
    </>
  );
}

function useLayers(current: Layer): Layer[] {
  const [layers, setLayers] = useState([current]);
  const top = layers.at(-1)!;
  if (top.key !== current.key) setLayers([top, current]);
  useEffect(() => {
    if (layers.length < 2) return;
    const timer = window.setTimeout(() => setLayers((list) => list.slice(-1)), FADE_MS);
    return () => window.clearTimeout(timer);
  }, [layers]);
  return layers;
}
