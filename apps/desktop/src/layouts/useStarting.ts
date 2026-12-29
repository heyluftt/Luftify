import { useSyncExternalStore } from "react";

export function isStarting(): boolean {
  return document.documentElement.hasAttribute("data-start");
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-start"] });
  return () => observer.disconnect();
}

export function useStarting(): boolean {
  return useSyncExternalStore(subscribe, isStarting, isStarting);
}
