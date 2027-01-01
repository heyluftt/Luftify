import { useMutation, useQuery } from "@tanstack/react-query";
import { Archive } from "lucide-react";
import { useState } from "react";
import { appLanguage, t } from "../../i18n";
import { BACKUP_QUERY_KEY, backupErrorKey, backupStatus, restoreBackup, saveBackup } from "./backup";

const when = (at: number) => new Date(at).toLocaleString(appLanguage(), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export function BackupSettings() {
  const [confirm, setConfirm] = useState(false);
  const status = useQuery({ queryKey: BACKUP_QUERY_KEY, queryFn: backupStatus });
  const save = useMutation({ mutationFn: saveBackup });
  const restore = useMutation({ mutationFn: restoreBackup, onSettled: () => setConfirm(false) });
  const busy = save.isPending || restore.isPending;
  const error = save.error ?? restore.error;
  const last = status.data?.lastMs;

  return (
    <div className="settings-backup">
      <div className="setting-row">
        <span className="setting-icon"><Archive aria-hidden="true" /></span>
        <span>
          <strong>{t("backup.title")}</strong>
          {status.data && <small>{last ? t("backup.last", { date: when(last) }) : t("backup.none")}</small>}
        </span>
        <div className="settings-backup-actions">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => { restore.reset(); save.mutate(); }}>
            {save.isPending ? t("backup.saving") : t("backup.save")}
          </button>
          <button type="button" className="secondary-button" disabled={busy} aria-expanded={confirm} onClick={() => { save.reset(); restore.reset(); setConfirm(true); }}>
            {t("backup.restore")}
          </button>
        </div>
      </div>
      {confirm && (
        <div className="settings-analytics-confirmation" role="alert">
          <span>
            <strong>{t("backup.confirm")}</strong>
            <small>{t("backup.confirmHint")}</small>
          </span>
          <div>
            <button type="button" className="text-button" disabled={busy} onClick={() => setConfirm(false)}>{t("close.cancel")}</button>
            <button type="button" className="secondary-button danger" disabled={busy} onClick={() => restore.mutate()}>
              {restore.isPending ? t("backup.restoring") : t("backup.choose")}
            </button>
          </div>
        </div>
      )}
      {save.data && <p className="settings-analytics-status success" role="status">{t("backup.saved")}</p>}
      {error !== null && <p className="settings-analytics-status error" role="alert">{t(backupErrorKey(error))}</p>}
    </div>
  );
}
