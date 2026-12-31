import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";

const START = 4;

interface Drag { key: string; item: HTMLElement; pointer: number; startX: number; startY: number; grabX: number; grabY: number; x: number; y: number; started: boolean }

export function useBadgeDrag(list: RefObject<HTMLElement | null>, keys: string[], onDrop: (keys: string[]) => void) {
  const drag = useRef<Drag | null>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const shown = order ?? keys;
  // loslassen kann vor dem nächsten render kommen
  const latest = useRef(shown);
  latest.current = shown;

  // layoutwerte, die anderen gleiten evtl. noch
  const follow = () => {
    const active = drag.current;
    const box = list.current;
    if (!active?.started || !box) return;
    const origin = box.getBoundingClientRect();
    const { item } = active;
    const x = active.x - active.grabX - origin.left;
    const y = active.y - active.grabY - origin.top;
    item.style.translate = `${x - item.offsetLeft}px ${y - item.offsetTop}px`;
    const middle = x + item.offsetWidth / 2;
    const line = y + item.offsetHeight / 2;
    const others = [...box.querySelectorAll<HTMLElement>("[data-flip]")].filter((other) => other !== item);
    const before = others.filter((other) => {
      const top = other.offsetTop, bottom = top + other.offsetHeight;
      return line > bottom || (line >= top && middle > other.offsetLeft + other.offsetWidth / 2);
    });
    const next = others.map((other) => other.dataset.flip!);
    next.splice(before.length, 0, active.key);
    if (next.join() === latest.current.join()) return;
    latest.current = next;
    setOrder(next);
  };
  useLayoutEffect(follow);
  const settle = useRef(0);
  useEffect(() => () => window.clearTimeout(settle.current), []);

  const finish = (keep: boolean) => {
    const active = drag.current;
    drag.current = null;
    if (!active?.started) return;
    active.item.dataset.dropping = "";
    active.item.style.translate = "";
    settle.current = window.setTimeout(() => { delete active.item.dataset.dropping; setDragging(null); }, 240);
    if (keep && latest.current.join() !== keys.join()) onDrop(latest.current);
    setOrder(null);
  };

  return {
    shown,
    dragging,
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        const target = event.target as HTMLElement;
        const item = target.closest<HTMLElement>("[data-flip]");
        if (event.button !== 0 || drag.current || !item || !target.closest("[data-grip]:not(:disabled)")) return;
        const box = item.getBoundingClientRect();
        drag.current = { key: item.dataset.flip!, item, pointer: event.pointerId, startX: event.clientX, startY: event.clientY, grabX: event.clientX - box.left, grabY: event.clientY - box.top, x: event.clientX, y: event.clientY, started: false };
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
          setDragging(active.key);
        }
        follow();
      },
      onPointerUp: () => finish(true),
      onPointerCancel: () => finish(false),
      onDragStart: (event: { preventDefault: () => void }) => event.preventDefault(),
    },
  };
}
