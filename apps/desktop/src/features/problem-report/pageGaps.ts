import { isTauri } from "@tauri-apps/api/core";
import { logClientError } from "../../services/clientLog";

const TICK_MS = 1_000;
const GAP_MS = 1_000;
/** longer means the PC slept */
const SLEPT_MS = 60_000;
const REPORT_EVERY_MS = 60_000;

type Gap = { ms: number; kind: "page" | "picture"; page: string; theme: string };

export function watchPageGaps(): void {
  if (!isTauri()) return;
  let worst: Gap | undefined;
  let count = 0;
  let reportedAt = -Infinity;
  let watching = inView();
  let frame: { askedAt: number; seen: boolean } | undefined;
  let last = performance.now();

  const note = (ms: number, kind: Gap["kind"]) => {
    if (ms < GAP_MS || ms > SLEPT_MS) return;
    count += 1;
    if (!worst || ms > worst.ms) {
      worst = { ms, kind, page: location.hash.split(/[/?]/)[1] || "home", theme: document.documentElement.dataset.theme ?? "" };
    }
  };

  window.setInterval(() => {
    const now = performance.now();
    const late = now - last - TICK_MS;
    last = now;
    const watched = watching;
    watching = inView();
    if (watched && watching) note(late, "page");
    if (worst && now - reportedAt > REPORT_EVERY_MS) {
      logClientError("page.gap", `${worst.kind} froze ${Math.round(worst.ms)} ms, ${worst.page}, ${worst.theme}, ${count}x`);
      worst = undefined;
      count = 0;
      reportedAt = now;
    }
    if (frame && !watching) frame.seen = false;
    if (frame || !watching) return;
    // one frame per tick, sees a stuck gpu too
    const asked = frame = { askedAt: now, seen: true };
    requestAnimationFrame(() => {
      frame = undefined;
      if (asked.seen && inView()) note(performance.now() - asked.askedAt, "picture");
    });
  }, TICK_MS);
}

/** covered windows get no frames */
function inView() {
  return document.visibilityState === "visible" && document.hasFocus()
    && !document.documentElement.hasAttribute("data-window-idle");
}
