import type { ReactNode } from "react";

export type BrandPaint = (name: string) => string;

// anything moving inside an svg repaints, so one sheet each
export function BrandLayer({ className, children }: { className?: string; children: ReactNode }) {
  return <svg className={className ? `brand-layer ${className}` : "brand-layer"} viewBox="0 0 64 64" fill="none" focusable="false">{children}</svg>;
}
