import { useQueryClient } from "@tanstack/react-query";
import { listen } from "@tauri-apps/api/event";
import { useEffect } from "react";

export function SettingsEvents() {
  const client = useQueryClient();
  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void listen("settings://changed", () => {
      void client.invalidateQueries({ queryKey: ["settings"] });
    }).then((dispose) => { if (disposed) dispose(); else unlisten = dispose; }, () => undefined);
    return () => { disposed = true; unlisten?.(); };
  }, [client]);
  return null;
}
