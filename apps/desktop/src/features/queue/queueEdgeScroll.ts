const SLOW = 240;
const FAST = 1_300;

/** speed in px per second, returns stop */
export function startEdgeScroll(container: HTMLElement, speed: () => number, onScrolled: () => void) {
  let frame = 0;
  let before = performance.now();
  // small steps would round away on fast displays
  let rest = 0;
  const step = (now: number) => {
    frame = requestAnimationFrame(step);
    const seconds = Math.min(50, Math.max(0, now - before)) / 1_000;
    before = now;
    const current = speed();
    rest = current ? rest + current * seconds : 0;
    const whole = Math.trunc(rest);
    if (!whole) return;
    rest -= whole;
    const top = container.scrollTop;
    container.scrollTop = top + whole;
    if (container.scrollTop !== top) onScrolled();
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

export function edgeSpeed(container: HTMLElement, pointerY: number): number {
  const bounds = container.getBoundingClientRect();
  const edge = Math.min(72, bounds.height * 0.16);
  const upper = pointerY - bounds.top;
  const lower = bounds.bottom - pointerY;
  if (upper < edge) return -strength(upper, edge);
  if (lower < edge) return strength(lower, edge);
  return 0;
}

function strength(distance: number, edge: number): number {
  return SLOW + (1 - Math.max(0, distance) / edge) * (FAST - SLOW);
}
