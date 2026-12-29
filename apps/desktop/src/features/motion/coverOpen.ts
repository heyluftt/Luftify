import { useLayoutEffect, type RefObject } from "react";
import { motionLevel } from "./motionLevel";

const OPENERS = ".ds-tile-open, .artist-latest, .search-pick-open";
const FRESH_MS = 1_500;
const OPEN_MS = 560;

let opened: { rect: DOMRect; at: number } | undefined;

/** Remembers which cover was clicked, so the page it opens can take over from there. */
export function trackCoverOpens(): void {
  document.addEventListener("click", (event) => {
    const art = (event.target as Element | null)?.closest?.(OPENERS)?.querySelector(".album-art");
    opened = art ? { rect: art.getBoundingClientRect(), at: performance.now() } : undefined;
  }, true);
}

/** The cover travels from where it was clicked to its place on the new page. */
export function useCoverArrival(cover: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const from = opened;
    opened = undefined;
    const element = cover.current;
    if (!from || !element || performance.now() - from.at > FRESH_MS) return;
    if (motionLevel() !== "full" || typeof element.animate !== "function") return;
    // the page's own slide-in would shift and fade the cover on its way
    const page = element.closest<HTMLElement>(".page");
    if (page) page.style.animation = "none";
    // the old page may still be scrolled, that moves the sticky cover
    const scroller = element.closest(".page-scroll");
    if (scroller) scroller.scrollTop = 0;
    const to = element.getBoundingClientRect();
    if (!to.width || !from.rect.width) return;
    const scale = from.rect.width / to.width;
    element.animate(
      [
        { transformOrigin: "0 0", transform: `translate(${from.rect.left - to.left}px, ${from.rect.top - to.top}px) scale(${scale})` },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration: OPEN_MS, easing: "cubic-bezier(.22, 1.18, .36, 1)" },
    );
  }, [cover]);
}
