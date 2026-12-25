import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";

const START = 6;
const EDGE = 70;

interface Drag {
  id: string;
  row: HTMLElement;
  section: string;
  pointer: number;
  startX: number;
  startY: number;
  grabX: number;
  grabY: number;
  x: number;
  y: number;
  started: boolean;
  free: boolean;
  scroller: HTMLElement | null;
  frame: number;
}

function scrollerOf(element: HTMLElement) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (parent.scrollHeight > parent.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(parent).overflowY)) return parent;
  }
  return null;
}

export function useRowDrag(root: RefObject<HTMLElement | null>, { enabled, onStart, onMove }: {
  enabled: boolean;
  onStart: () => void;
  onMove: (id: string, over: string) => void;
}) {
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const move = useRef(onMove);
  move.current = onMove;

  // layout positions, so rows that are still gliding dont count twice
  const follow = () => {
    const active = drag.current;
    const box = root.current;
    if (!active?.started || !box) return;
    const origin = box.getBoundingClientRect();
    const { row } = active;
    row.style.translate = `${active.free ? active.x - active.grabX - origin.left - row.offsetLeft : 0}px ${active.y - active.grabY - origin.top - row.offsetTop}px`;
    const x = active.x - origin.left;
    const y = active.y - origin.top;
    for (const other of box.querySelectorAll<HTMLElement>(`.friend-row[data-section="${active.section}"]`)) {
      if (other === row || y < other.offsetTop || y > other.offsetTop + other.offsetHeight) continue;
      if (active.free && (x < other.offsetLeft || x > other.offsetLeft + other.offsetWidth)) continue;
      move.current(active.id, other.dataset.flip!);
      return;
    }
  };
  useLayoutEffect(follow);

  const edges = () => {
    const active = drag.current;
    if (!active?.started) return;
    const view = active.scroller?.getBoundingClientRect();
    if (active.scroller && view) {
      const pull = active.y < view.top + EDGE ? active.y - view.top - EDGE : active.y > view.bottom - EDGE ? active.y - view.bottom + EDGE : 0;
      if (pull) { active.scroller.scrollTop += Math.max(-14, Math.min(14, pull / 4)); follow(); }
    }
    active.frame = requestAnimationFrame(edges);
  };

  const finish = () => {
    const active = drag.current;
    drag.current = null;
    if (!active?.started) return;
    cancelAnimationFrame(active.frame);
    const swallow = (event: Event) => { event.stopPropagation(); event.preventDefault(); };
    window.addEventListener("click", swallow, { capture: true, once: true });
    window.setTimeout(() => window.removeEventListener("click", swallow, true), 0);
    active.row.dataset.dropping = "";
    active.row.style.translate = "";
    window.setTimeout(() => { delete active.row.dataset.dropping; setDragging(null); }, 260);
  };
  useEffect(() => () => { if (drag.current) cancelAnimationFrame(drag.current.frame); }, []);

  return {
    dragging,
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        const target = event.target as HTMLElement;
        const row = target.closest<HTMLElement>(".friend-row");
        if (!enabled || event.button !== 0 || drag.current || !row || !target.closest(".friend-row-head") || target.closest(".friend-end :is(a, button)")) return;
        const rect = row.getBoundingClientRect();
        drag.current = {
          id: row.dataset.flip!, row, section: row.dataset.section!, pointer: event.pointerId, startX: event.clientX, startY: event.clientY,
          grabX: event.clientX - rect.left, grabY: event.clientY - rect.top, x: event.clientX, y: event.clientY,
          started: false, free: row.hasAttribute("data-compact"), scroller: scrollerOf(row), frame: 0,
        };
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const active = drag.current;
        if (!active || event.pointerId !== active.pointer) return;
        active.x = event.clientX;
        active.y = event.clientY;
        if (!active.started) {
          if (Math.hypot(active.x - active.startX, active.y - active.startY) < START) return;
          active.started = true;
          try { event.currentTarget.setPointerCapture(active.pointer); } catch { /* pointer already gone */ }
          onStart();
          setDragging(active.id);
          active.frame = requestAnimationFrame(edges);
        }
        follow();
      },
      onPointerUp: finish,
      onPointerCancel: finish,
      onDragStart: (event: { preventDefault: () => void }) => event.preventDefault(),
    },
  };
}
