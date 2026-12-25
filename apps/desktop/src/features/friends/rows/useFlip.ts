import { useLayoutEffect, useRef, type RefObject } from "react";
import { motionLevel } from "../../motion/motionLevel";

const measure = (root: HTMLElement) => new Map(Array.from(root.querySelectorAll<HTMLElement>("[data-flip]"))
  .map((element) => [element.dataset.flip!, element.getBoundingClientRect()] as const));

export function useFlip(root: RefObject<HTMLElement | null>, order: string) {
  const last = useRef(order);
  const before = useRef<Map<string, DOMRect> | null>(null);
  // still the old layout here
  if (order !== last.current && root.current && !before.current) before.current = measure(root.current);
  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    last.current = order;
    if (!from || !root.current || motionLevel() !== "full") return;
    for (const element of root.current.querySelectorAll<HTMLElement>("[data-flip]")) {
      const old = from.get(element.dataset.flip!);
      if (!old || typeof element.animate !== "function" || element.hasAttribute("data-dragging")) continue;
      const now = element.getBoundingClientRect();
      const x = old.left - now.left;
      const y = old.top - now.top;
      if (Math.abs(x) < 2 && Math.abs(y) < 2) continue;
      element.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
        { duration: 640, easing: "cubic-bezier(.22, 1.3, .36, 1)" });
    }
  }, [order, root]);
}
