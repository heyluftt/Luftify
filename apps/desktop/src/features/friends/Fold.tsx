import { useEffect, useState, type ReactNode } from "react";

export function Fold({ open, id, className, keep, children }: { open: boolean; id?: string; className?: string; keep?: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) return setMounted(true);
    // after the closing has played out
    const timer = window.setTimeout(() => setMounted(false), 600);
    return () => window.clearTimeout(timer);
  }, [open]);
  return <div id={id} className={className ? `fold ${className}` : "fold"} data-open={open || undefined} inert={!open}>
    <div className="fold-inner">{(open || mounted || keep) && children}</div>
  </div>;
}
