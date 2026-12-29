import { Play } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlbumArt } from "../../../components/AlbumArt";
import { t } from "../../../i18n";

/** Name and play button stay reachable once the header has scrolled away. */
export function ArtistBar({ name, image, onPlay }: { name: string; image: string | undefined; onPlay: (() => void) | undefined }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [surface, setSurface] = useState<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);

  useLayoutEffect(() => {
    const shell = anchor.current?.closest<HTMLElement>(".content-shell") ?? null;
    setSurface(shell);
    const scroller = shell?.querySelector<HTMLElement>(".page-scroll");
    if (!anchor.current || !scroller || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setShown(Boolean(entry && !entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0))),
      { root: scroller },
    );
    observer.observe(anchor.current);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <span ref={anchor} className="artist-bar-anchor" aria-hidden="true" />
      {surface && createPortal(
        <div className={shown ? "artist-bar is-shown" : "artist-bar"} inert={!shown}>
          {onPlay && (
            <button type="button" className="play-fab" aria-label={t("entity.playName", { name })} onClick={onPlay}>
              <Play fill="currentColor" size={17} aria-hidden="true" />
            </button>
          )}
          <AlbumArt title={name} size="tiny" image={image} />
          <strong title={name}>{name}</strong>
        </div>,
        surface,
      )}
    </>
  );
}
