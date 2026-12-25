import { invoke } from "@tauri-apps/api/core";
import { useEffect } from "react";
import { create } from "zustand";

const KEY = "luft.glass.through";

function stored(): boolean {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

export const useGlassThrough = create<{ enabled: boolean; set: (enabled: boolean) => void }>((set) => ({
  enabled: stored(),
  set: (enabled) => {
    try { localStorage.setItem(KEY, enabled ? "on" : "off"); } catch { /* stays for this session */ }
    set({ enabled });
  },
}));

// windows zeichnet weich, was hinter dem fenster liegt
export function useGlassWindow(active: boolean) {
  const enabled = useGlassThrough((state) => state.enabled);
  useEffect(() => {
    const root = document.documentElement;
    if (!active) return;
    const through = enabled;
    let live = true;
    invoke("set_window_glass", { enabled: through })
      .then(() => { if (live) root.dataset.glass = through ? "through" : "solid"; })
      .catch(() => { if (live) root.dataset.glass = "solid"; });
    return () => {
      live = false;
      delete root.dataset.glass;
      if (through) void invoke("set_window_glass", { enabled: false }).catch(() => undefined);
    };
  }, [active, enabled]);
}
