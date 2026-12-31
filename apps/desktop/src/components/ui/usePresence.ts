import { useCallback, useEffect, useRef, useState } from "react";
import { useLessMotion } from "../../features/motion/motionLevel";

// --duration-fast plus room for late frames
const EXIT_MS = 240;

/** stays mounted while fading out */
export function usePresence(open: boolean, exitMs = EXIT_MS) {
  const still = useLessMotion();
  const [lingers, setLingers] = useState(open);
  if (open && !lingers) setLingers(true);

  useEffect(() => {
    if (open || !lingers) return;
    const timer = window.setTimeout(() => setLingers(false), still ? 0 : exitMs);
    return () => window.clearTimeout(timer);
  }, [exitMs, lingers, open, still]);

  const closing = !open && lingers && !still;
  return { mounted: open || closing, closing, exit: exitProps(closing) };
}

export function exitProps(closing: boolean) {
  return { inert: closing, "data-closing": closing || undefined };
}

/** same for things that close themselves */
export function useExit(onClosed: () => void) {
  const [open, setOpen] = useState(true);
  const { mounted } = usePresence(open);
  const closed = useRef(onClosed);
  closed.current = onClosed;

  useEffect(() => {
    if (!mounted) closed.current();
  }, [mounted]);

  const close = useCallback(() => setOpen(false), []);
  const reopen = useCallback(() => setOpen(true), []);
  // until the owner takes it away, else it flashes up once more
  const closing = !open;
  return { open, closing, exit: exitProps(closing), close, reopen };
}
