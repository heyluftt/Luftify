import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function Crossfade({ id, className, children }: { id: string; className: string; children: ReactNode }) {
  const [shown, setShown] = useState(id);
  const [gone, setGone] = useState<{ id: string; node: ReactNode } | null>(null);
  const latest = useRef(children);
  if (shown !== id) {
    setGone({ id: shown, node: latest.current });
    setShown(id);
  }
  useLayoutEffect(() => { latest.current = children; });
  useEffect(() => {
    if (!gone) return;
    const timer = window.setTimeout(() => setGone(null), 420);
    return () => window.clearTimeout(timer);
  }, [gone]);
  return <div className="crossfade">
    {gone && gone.id !== id && <div key={gone.id} className={className} data-gone="" inert>{gone.node}</div>}
    <div key={id} className={className}>{children}</div>
  </div>;
}
