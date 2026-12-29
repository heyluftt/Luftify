import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DatabaseBackup } from "lucide-react";
import { t } from "../../../i18n";
import { playedAgo } from "../profile/friendsTime";
import { friendsErrorText } from "../useFriends";
import { ADMIN_QUERY_KEY, adminBackup, megabytes, type AdminOverview } from "./adminApi";
import { needs } from "./adminDays";

export function LuftServer({ admin, disabled }: { admin: AdminOverview; disabled: boolean }) {
  const client = useQueryClient();
  const backup = useMutation({ mutationFn: adminBackup, onSuccess: () => void client.invalidateQueries({ queryKey: ADMIN_QUERY_KEY }) });
  const { server } = admin;
  if (!server) return null;
  const open = needs(admin, Date.now());
  const failed = friendsErrorText(backup.error);
  const share = Math.min(1, admin.mediaBytes / Math.max(1, admin.mediaLimitBytes));
  return <section className="luft-card" id="luft-server" aria-labelledby="luft-server-title">
    <h3 id="luft-server-title">{t("luftAdmin.server")}</h3>
    <dl className="luft-facts">
      <div><dt>{t("luftAdmin.running")}</dt><dd>{server.startedAtMs ? playedAgo(server.startedAtMs) : "—"}</dd></div>
      <div><dt>{t("luftAdmin.inRooms")}</dt><dd>{server.roomMembers ? t(server.roomMembers === 1 ? "luftAdmin.personOne" : "luftAdmin.persons", { n: server.roomMembers }) : t("luftAdmin.nobody")}</dd></div>
      <div><dt>{t("luftAdmin.database")}</dt><dd>{t("luftAdmin.mb", { n: megabytes(server.databaseBytes) })}</dd></div>
      <div data-warn={open.includes("storage") || undefined}><dt>{t("luftAdmin.storage")}</dt><dd>{t("luftAdmin.storageValue", { used: megabytes(admin.mediaBytes), max: megabytes(admin.mediaLimitBytes) })}</dd>
        <i className="luft-meter"><b style={{ width: `${share * 100}%` }} /></i></div>
      {server.backups !== undefined && <div data-warn={open.includes("backup") || undefined}><dt>{t("luftAdmin.autoBackup")}</dt>
        <dd>{server.lastBackupMs ? playedAgo(server.lastBackupMs) : t("luftAdmin.autoBackupNone")}</dd></div>}
    </dl>
    <button type="button" className="secondary-button" disabled={disabled || backup.isPending} title={t("luftAdmin.backupHint")} onClick={() => backup.mutate()}>
      <DatabaseBackup size={15} aria-hidden="true" />{t(backup.isPending ? "luftAdmin.backupRunning" : "luftAdmin.backupMake")}
    </button>
    {backup.isSuccess && <p className="luft-done" role="status">{t("luftAdmin.backupSaved", { path: backup.data })}</p>}
    {backup.isError && <p className="friends-inline-error" role="alert">{failed === t("friends.error.generic") ? t("luftAdmin.backupFailed") : failed}</p>}
  </section>;
}
