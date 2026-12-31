const listeners = new Set<() => void>();
let ratio = 0;
let query: MediaQueryList | undefined;

// resize meldet einen anderen bildschirm nicht immer
function look() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
  const now = window.devicePixelRatio || 1;
  if (now === ratio) return;
  query?.removeEventListener?.("change", look);
  query = window.matchMedia(`(resolution: ${now}dppx)`);
  query.addEventListener?.("change", look);
  const first = !ratio;
  ratio = now;
  if (!first) listeners.forEach((tell) => tell());
}
look();
if (typeof window !== "undefined") window.addEventListener("resize", look);

export const onRatio = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };
