import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useMotionChoice } from "./motionLevel";

/** While a game fills a screen, decoration stands still and leaves it the GPU. */
export function restDuringGames(): void {
  if (!isTauri()) return;
  const window = getCurrentWindow();
  const { rest } = useMotionChoice.getState();
  const check = () => void invoke<boolean>("fullscreen_app_active").then(rest).catch(() => undefined);
  void window.listen<boolean>("window://fullscreen-app", ({ payload }) => rest(payload));
  void window.onFocusChanged(({ payload: focused }) => { if (focused) rest(false); else check(); });
  check();
}
