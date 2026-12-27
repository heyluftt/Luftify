import { motionLevel } from "../../motion/motionLevel";

const MS = 520;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

const picture = (art: HTMLElement | null | undefined) => art?.style.backgroundImage.match(/url\((?:"[^"]*"|[^)]*)\)/)?.[0];

// the small cover of a row glides into the big one below
export function glideCover(source: HTMLElement, from: DOMRect, target: HTMLElement) {
  // nicht per rect: die karte wächst beim aufgehen noch
  const size = { width: target.offsetWidth, height: target.offsetHeight };
  if (motionLevel() !== "full" || !from.width || !size.width) return;
  // in zielgröße gebaut und verkleinert, sonst wird das kleine cover unscharf hochgezogen
  const ghost = target.cloneNode(true) as HTMLElement;
  const art = ghost.querySelector<HTMLElement>(".album-art");
  const small = picture(source.querySelector<HTMLElement>(".album-art"));
  let sharp = false;
  const sharpen = () => {
    const big = picture(target.querySelector<HTMLElement>(".album-art"));
    if (!art || !small || sharp || !big) return;
    art.style.backgroundImage = `${big}, ${small}`;
    sharp = true;
  };
  if (art && small) art.style.backgroundImage = small;
  sharpen();
  const shrink = from.width / size.width;
  Object.assign(ghost.style, {
    position: "fixed", zIndex: "40", left: `${from.left}px`, top: `${from.top}px`, width: `${size.width}px`, height: `${size.height}px`,
    margin: "0", animation: "none", pointerEvents: "none", transformOrigin: "0 0", transform: `scale(${shrink})`,
  });
  document.body.append(ghost);
  target.dataset.landing = "";
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / MS);
    const to = target.getBoundingClientRect();
    if (!target.isConnected || !to.width) return land();
    sharpen();
    const k = ease(t);
    ghost.style.transform = `translate(${(to.left - from.left) * k}px, ${(to.top - from.top) * k}px) scale(${shrink + (1 - shrink) * k})`;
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
