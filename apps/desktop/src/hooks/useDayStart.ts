import { useSyncExternalStore } from "react";

// long timers drift in standby
const CHECK_EVERY_MS = 60_000;
const listeners = new Set<() => void>();
let timer: number | undefined;

function dayStart(): number {
  return new Date().setHours(0, 0, 0, 0);
}

function check() {
  window.clearTimeout(timer);
  const untilMidnight = new Date().setHours(24, 0, 0, 0) - Date.now();
  timer = window.setTimeout(check, Math.min(untilMidnight, CHECK_EVERY_MS));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    check();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.clearTimeout(timer);
    window.removeEventListener("focus", check);
    document.removeEventListener("visibilitychange", check);
  };
}

/** today's local midnight */
export function useDayStart(): number {
  return useSyncExternalStore(subscribe, dayStart);
}
