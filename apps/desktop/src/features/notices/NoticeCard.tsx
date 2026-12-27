import { useState } from "react";
import { NoticeActions } from "./NoticeActions";
import { NoticeAside, NoticeCopy, NoticeFace } from "./NoticeBody";
import { NoticeShell } from "./NoticeShell";
import { useNotices, type AppNotice } from "./noticeStore";

const SHOWN_MS = 7_000;

export function NoticeCard({ notice, sweep }: { notice: AppNotice; sweep: boolean }) {
  const dismiss = useNotices((state) => state.dismiss);
  const acknowledge = useNotices((state) => state.acknowledge);
  const [ms] = useState(() => notice.untilMs ? Math.max(1_000, notice.untilMs - Date.now()) : SHOWN_MS);
  return <NoticeShell kind={notice.kind} to={notice.action?.to} ms={ms} round={notice.text} gone={sweep} onClose={() => dismiss(notice.id)}
    actions={notice.ask && ((leave) => <NoticeActions ask={notice.ask!} name={notice.person?.name ?? ""} onDone={(left) => { if (left) acknowledge(notice.id); else leave(); }} />)}>
    <NoticeFace notice={notice} fresh />
    <NoticeCopy notice={notice} />
    <NoticeAside notice={notice} />
  </NoticeShell>;
}
