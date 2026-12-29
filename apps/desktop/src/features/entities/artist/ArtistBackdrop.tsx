import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { HeroImage } from "../../../components/entity/HeroImage";

interface ArtistBackdropProps {
  image: string | undefined;
  /** No wide picture: the square portrait stands on the right. */
  portrait: boolean;
  tint: CSSProperties | undefined;
  onError: () => void;
}

/** Lies behind topbar and page and leaves more slowly than the page scrolls. */
export function ArtistBackdrop({ image, portrait, tint, onError }: ArtistBackdropProps) {
  const anchor = useRef<HTMLSpanElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [surface, setSurface] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    setSurface(anchor.current?.closest<HTMLElement>(".content-shell") ?? null);
  }, []);

  useLayoutEffect(() => {
    const scroller = surface?.querySelector<HTMLElement>(".page-scroll");
    const element = layer.current;
    if (!surface || !scroller || !element) return;
    const update = () => {
      const offset = scroller.scrollTop;
      const height = element.offsetHeight || 1;
      const gone = offset >= height;
      element.style.visibility = gone ? "hidden" : "";
      surface.toggleAttribute("data-backdrop", offset < height * 0.5);
      if (gone) return;
      element.style.transform = `translate3d(0, ${offset * -0.7}px, 0)`;
      element.style.opacity = String(Math.max(0, 1 - offset / height));
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", update);
      delete surface.dataset.backdrop;
    };
  }, [surface]);

  return (
    <>
      <span ref={anchor} hidden aria-hidden="true" />
      {surface && createPortal(
        <div ref={layer} className={portrait ? "artist-backdrop is-portrait" : "artist-backdrop"} style={tint} aria-hidden="true">
          <div className={tint ? "artist-backdrop-wash is-tinted" : "artist-backdrop-wash"} />
          {image && <HeroImage key={image} image={image} onError={onError} />}
        </div>,
        surface,
      )}
    </>
  );
}
