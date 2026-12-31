import { useEffect, useRef, useState } from "react";

// useDeferredValue starves while dragging
export function useThrottled<T>(value: T, gap: number): T {
  const [shown, setShown] = useState(value);
  const latest = useRef(value);
  const timer = useRef<number | undefined>(undefined);
  const drawn = useRef(0);
  latest.current = value;
  useEffect(() => { drawn.current = performance.now(); }, [shown]);
  useEffect(() => {
    if (value === shown || timer.current !== undefined) return;
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setShown(latest.current);
    }, drawn.current + gap - performance.now());
  }, [value]);
  useEffect(() => () => { window.clearTimeout(timer.current); timer.current = undefined; }, []);
  return shown;
}
