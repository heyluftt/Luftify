import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { prefersLessMotion } from "../motion/motionLevel";

const CLOSE_MS = 220;

const tempo = () => Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--motion-scale")) || 1;

export function useStoryPresence(dialog: RefObject<HTMLElement | null>, onClose: () => void) {
  const [closing, setClosing] = useState(false);
  const done = useRef(onClose);
  done.current = onClose;

  useLayoutEffect(() => {
    const card = dialog.current;
    const source = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    if (card?.animate && !prefersLessMotion()) {
      const to = card.getBoundingClientRect();
      const from = source?.getBoundingClientRect();
      const x = from ? from.left + from.width / 2 - to.left - to.width / 2 : 0;
      const y = from ? from.top + from.height / 2 - to.top - to.height / 2 : 30;
      card.animate(
        [{ opacity: 0, transform: `translate(${x * .6}px, ${y * .6}px) scale(.5)` }, { opacity: 1, offset: .4 }, { transform: "none" }],
        { duration: 460 * tempo(), easing: "cubic-bezier(.22, 1, .36, 1)" },
      );
    }
    card?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      source?.focus({ preventScroll: true });
    };
  }, [dialog]);

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => done.current(), prefersLessMotion() ? 0 : CLOSE_MS * tempo());
    return () => window.clearTimeout(timer);
  }, [closing]);

  return { closing, close: useCallback(() => setClosing(true), []) };
}
