import { t } from "../../i18n";
import { isMedia, mediaCanOpen, mediaCanQueue, type PaletteItem } from "./paletteTypes";
import type { PaletteRunMode } from "./usePaletteRunner";

export type PaletteItemAction = { mode: PaletteRunMode; icon: "play" | "open" | "queue"; label: string };

export function paletteActions(item: PaletteItem | undefined): PaletteItemAction[] {
  if (!item || item.disabled) return [];
  const opens = item.action.kind === "link" && item.action.link.kind !== "track";
  const plays = isMedia(item) || item.action.kind === "link";
  const actions: PaletteItemAction[] = [
    { mode: "primary", icon: opens ? "open" : "play", label: t(opens ? "command.action.open" : plays ? "command.action.play" : "command.action.run") },
  ];
  if (!opens && mediaCanOpen(item)) actions.push({ mode: "open", icon: "open", label: t("command.action.open") });
  if (mediaCanQueue(item)) actions.push({ mode: "queue", icon: "queue", label: t("command.action.queue") });
  return actions;
}
