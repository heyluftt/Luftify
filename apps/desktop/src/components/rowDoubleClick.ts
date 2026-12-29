import { useRef, type MouseEvent } from "react";

export function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof Element
    && Boolean(target.closest("button, a, input, [role='button'], [data-no-row-play]"));
}

/** Double click anywhere on a song row, except its buttons and links. */
export function useRowDoubleClick(play: (() => void) | undefined) {
  // first click may have hit another page
  const armed = useRef(false);
  return {
    onMouseDown: (event: MouseEvent) => {
      if (event.detail > 1 && !isInteractiveTarget(event.target)) event.preventDefault();
    },
    onClick: (event: MouseEvent) => {
      if (event.detail === 1) armed.current = !isInteractiveTarget(event.target);
    },
    onDoubleClick: (event: MouseEvent) => {
      const start = armed.current && !isInteractiveTarget(event.target);
      armed.current = false;
      if (start) play?.();
    },
  };
}
