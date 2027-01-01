import { invoke } from "@tauri-apps/api/core";
import type { MessageKey } from "../../i18n";

export const BACKUP_QUERY_KEY = ["backup"] as const;

export const backupStatus = () => invoke<{ lastMs: number | null }>("get_backup_status");
/** false: dialog closed */
export const saveBackup = () => invoke<boolean>("save_backup");
export const restoreBackup = () => invoke<void>("restore_backup");

export function backupErrorKey(error: unknown): MessageKey {
  const message = typeof error === "object" && error !== null && "message" in error ? error.message : "";
  return message === "backup.noSpace" || message === "backup.notABackup" ? message : "backup.failed";
}
