import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useMotionChoice, type FullscreenApp } from "./motionLevel";

/** Decoration stands still behind a game, beside one only if the user wants that. */
export function restDuringGames(): void {
  if (!isTauri()) return;
  const window = getCurrentWindow();
  const { setGame } = useMotionChoice.getState();
  const check = () => void invoke<FullscreenApp>("fullscreen_app").then(setGame).catch(() => undefined);
  void window.listen<FullscreenApp>("window://fullscreen-app", ({ payload }) => setGame(payload));
  void window.onFocusChanged(({ payload: focused }) => { if (focused) setGame("none"); else check(); });
  check();
}
