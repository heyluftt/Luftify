import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isTauri } from "@tauri-apps/api/core";
import { MessageSquareWarning } from "lucide-react";
import { useState } from "react";
import { t } from "../../i18n";
import { useFriends } from "../friends/useFriends";
import { NoticeShell } from "../notices/NoticeShell";
import { canReport, problemReportApi } from "./problemReportApi";
import { ProblemReportDialog } from "./ProblemReportDialog";

const QUERY_KEY = ["previous-session"] as const;

/** After a crash or a hang: offer "Report a problem" once, with the facts in the diagnostics. */
export function CrashPrompt() {
  const client = useQueryClient();
  const friends = useFriends();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const previous = useQuery({ queryKey: QUERY_KEY, queryFn: problemReportApi.previousSession, enabled: isTauri(), staleTime: Infinity, retry: false });
  const session = previous.data;
  const reachable = friends.data?.connection === "online" && canReport(friends.data.snapshot);
  if (!session || !reachable) return null;
  const hang = session.cause === "hang";
  const dismiss = () => {
    client.setQueryData(QUERY_KEY, null);
    void problemReportApi.dismissPreviousSession().catch(() => undefined);
  };
  if (open) {
    // Dismissed on closing, so the dialog can still say thanks.
    return <ProblemReportDialog initialMessage={t(hang ? "crash.messageHang" : "crash.message")}
      onClose={() => { setOpen(false); if (sent) dismiss(); }} onSent={() => setSent(true)} />;
  }
  return <NoticeShell kind="report" onClose={dismiss} actions={() => <div className="notice-actions">
    <button type="button" className="secondary-button" onClick={() => setOpen(true)}>{t("report.title")}</button>
  </div>}>
    <span className="notice-face" data-symbol="" aria-hidden="true"><MessageSquareWarning size={18} /></span>
    <span className="notice-copy"><strong><b>{t(hang ? "crash.titleHang" : "crash.title")}</b></strong></span>
  </NoticeShell>;
}
