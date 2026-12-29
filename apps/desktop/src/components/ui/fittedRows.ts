import { useLayoutEffect, useRef, useState } from "react";

/** Shows as many whole rows of an auto-fill grid as asked for, the rest on demand. */
export function useFittedRows<T>(items: readonly T[], rows: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(6);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    const measure = () => {
      const count = getComputedStyle(grid).gridTemplateColumns.split(" ").filter((part) => part.endsWith("px")).length;
      if (count > 0) setColumns(count);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [items.length > 0]);

  const fits = columns * rows;
  return {
    ref,
    shown: open ? items : items.slice(0, fits),
    more: items.length > fits,
    open,
    toggle: () => setOpen((value) => !value),
  };
}
