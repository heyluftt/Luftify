import { useRef, type MouseEvent, type PointerEvent } from "react";

const FAR = 110;
const FAST = .55;

export function useSwipeAway(onAway: () => void) {
  const drag = useRef<{ x: number; at: number; dx: number; speed: number; moved: boolean } | null>(null);
  const swiped = useRef(false);
  const end = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const held = drag.current;
    drag.current = null;
    if (!held?.moved) return;
    swiped.current = true;
    const card = event.currentTarget;
    delete card.dataset.dragging;
    if (!cancelled && (held.dx > FAR || (held.dx > 24 && held.speed > FAST))) return onAway();
    card.style.removeProperty("--swipe");
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      swiped.current = false;
      if (event.button || (event.target as Element).closest("button, input")) return;
      drag.current = { x: event.clientX, at: event.timeStamp, dx: 0, speed: 0, moved: false };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const held = drag.current;
      if (!held) return;
      const raw = event.clientX - held.x;
      if (!held.moved) {
        if (Math.abs(raw) < 6) return;
        held.moved = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.dataset.dragging = "";
      }
      const dx = raw > 0 ? raw : raw * .12;
      held.speed = (dx - held.dx) / Math.max(1, event.timeStamp - held.at);
      held.dx = dx;
      held.at = event.timeStamp;
      event.currentTarget.style.setProperty("--swipe", `${dx}px`);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => end(event, false),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => end(event, true),
    onClickCapture: (event: MouseEvent) => {
      if (!swiped.current) return;
      swiped.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
