import { useEffect, useLayoutEffect, useState, type CSSProperties } from "react";

import { motionLevel } from "../motion/motionLevel";
import { START_PARTS, type StartPart } from "./useStartFlow";

const REGIONS = ".sidebar, .content-shell, .playerbar";

/**
 * Marks the document while the start runs: `data-start` turns the app into
 * its outline and `data-start-<part>` lets a region appear
 * (styles/components/start-flow.css).
 */
export function useStartSurface(active: boolean, shown: readonly StartPart[], setup: boolean): void {
  // Before the first paint, so the finished app never flashes up.
  useLayoutEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    root.setAttribute("data-start", "");
    return () => {
      root.removeAttribute("data-start");
      root.removeAttribute("data-start-setup");
      START_PARTS.forEach((part) => root.removeAttribute(`data-start-${part}`));
    };
  }, [active]);

  useLayoutEffect(() => {
    if (active) document.documentElement.toggleAttribute("data-start-setup", setup);
  }, [active, setup]);

  useLayoutEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    START_PARTS.forEach((part) => root.toggleAttribute(`data-start-${part}`, shown.includes(part)));
  }, [active, shown]);

  // Nothing behind the start can be clicked or tabbed into.
  useEffect(() => {
    if (!active) return;
    const regions = [...document.querySelectorAll<HTMLElement>(REGIONS)];
    regions.forEach((region) => { region.inert = true; });
    return () => regions.forEach((region) => { region.inert = false; });
  }, [active]);
}

const TILTED = `${REGIONS}, .app-frame > :is(.rose-chamber, .redline-atmosphere, .prisma-atmosphere, .polaris-sky, .aeris-scene, .violet-night, .pixelpop-scene, .modular-scene)`;

/** every region turns around the same point, looks like one body */
export function useStartScene(active: boolean, scene: string | undefined): void {
  useLayoutEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    const place = () => {
      const x = window.innerWidth * .8;
      const y = window.innerHeight * .5;
      // rects are already turned
      document.querySelectorAll<HTMLElement>(TILTED).forEach((region) => {
        region.style.transformOrigin = `${x - region.offsetLeft}px ${y - region.offsetTop}px`;
      });
    };
    place();
    window.addEventListener("resize", place);
    // another look brings its own backdrop
    const added = new MutationObserver(place);
    const frame = document.querySelector(".app-frame");
    if (frame) added.observe(frame, { childList: true });
    return () => {
      added.disconnect();
      window.removeEventListener("resize", place);
      root.removeAttribute("data-start-scene");
      document.querySelectorAll<HTMLElement>(TILTED).forEach((region) => {
        for (const name of ["transform-origin", "--start-rx", "--start-ry"]) region.style.removeProperty(name);
      });
    };
  }, [active, scene]);

  useLayoutEffect(() => {
    if (!active) return;
    if (scene) document.documentElement.dataset.startScene = scene;
    else delete document.documentElement.dataset.startScene;
  }, [active, scene]);

  useEffect(() => {
    if (!active || !scene || motionLevel() !== "full") return;
    let frame = 0;
    const lean = (event: PointerEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const ry = (event.clientX / window.innerWidth - .5) * 7;
        const rx = (.5 - event.clientY / window.innerHeight) * 5;
        document.querySelectorAll<HTMLElement>(TILTED).forEach((region) => {
          region.style.setProperty("--start-rx", rx.toFixed(2));
          region.style.setProperty("--start-ry", ry.toFixed(2));
        });
      });
    };
    window.addEventListener("pointermove", lean, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("pointermove", lean); };
  }, [active, scene]);
}

/** without transforms, the app may still be turning */
function restingBox(element: HTMLElement) {
  let left = element.offsetLeft;
  let top = element.offsetTop;
  for (let node = element.offsetParent as HTMLElement | null; node; node = node.offsetParent as HTMLElement | null) {
    left += node.offsetLeft + node.clientLeft;
    top += node.offsetTop + node.clientTop;
  }
  return { left, top, width: element.offsetWidth, height: element.offsetHeight };
}

/** Where the search bar sits, so the loading indicator can take exactly its place. */
export function useSearchSlot(active: boolean): CSSProperties {
  const [slot, setSlot] = useState<ReturnType<typeof restingBox> | undefined>(undefined);

  useLayoutEffect(() => {
    if (!active) return;
    const search = document.querySelector<HTMLElement>(".global-search");
    const measure = () => setSlot(search ? restingBox(search) : undefined);
    measure();
    window.addEventListener("resize", measure);
    // The search bar also moves while fonts and the sidebar settle.
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    for (const element of [search, document.querySelector(".content-shell")]) {
      if (element) observer?.observe(element);
    }
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [active]);

  if (!slot || slot.width === 0) return {};
  return {
    "--start-x": `${slot.left}px`,
    "--start-y": `${slot.top}px`,
    "--start-w": `${slot.width}px`,
    "--start-h": `${slot.height}px`,
  } as CSSProperties;
}
