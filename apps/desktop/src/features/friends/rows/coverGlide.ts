import { motionLevel } from "../../motion/motionLevel";

const MS = 520;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

// the small cover of a row glides into the big one below
export function glideCover(source: HTMLElement, from: DOMRect, target: HTMLElement) {
  if (motionLevel() !== "full" || !from.width) return;
  const ghost = source.cloneNode(true) as HTMLElement;
  Object.assign(ghost.style, {
    position: "fixed", zIndex: "40", left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`,
    margin: "0", animation: "none", pointerEvents: "none", transformOrigin: "0 0", willChange: "transform",
  });
  document.body.append(ghost);
  target.dataset.landing = "";
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / MS);
    const to = target.getBoundingClientRect();
    if (!target.isConnected || !to.width) return land();
    const k = ease(t);
    ghost.style.transform = `translate(${(to.left - from.left) * k}px, ${(to.top - from.top) * k}px) scale(${1 + (to.width / from.width - 1) * k})`;
    if (t < 1) requestAnimationFrame(step);
    else land();
  };
  const land = () => {
    window.clearTimeout(rescue);
    ghost.remove();
    delete target.dataset.landing;
    target.dataset.landed = "";
  };
  // no frames while the window is hidden
  const rescue = window.setTimeout(land, MS + 300);
  requestAnimationFrame(step);
}
