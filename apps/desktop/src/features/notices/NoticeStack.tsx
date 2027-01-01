import { useEffect, useState } from "react";
import { t } from "../../i18n";
import { useStarting } from "../../layouts/useStarting";
import { CrashPrompt } from "../problem-report/CrashPrompt";
import { UpdateNotice } from "../updates/UpdateNotice";
import { AnnouncementNotice } from "./AnnouncementNotice";
import { FlashNotice } from "./FlashNotice";
import { NoticeCard } from "./NoticeCard";
import { useNotices } from "./noticeStore";
import { RemovalNotice } from "./RemovalNotice";
import { useNoticeWatchers } from "./useNoticeWatchers";

/** Bottom right above the player: the update card and short in-app notices. */
export function NoticeStack() {
  useNoticeWatchers();
  const notices = useNotices((state) => state.notices);
  const starting = useStarting();
  const [sweep, setSweep] = useState(false);
  useEffect(() => { if (!notices.length) setSweep(false); }, [notices.length]);
  if (starting) return null;
  return <div className="app-notices">
    {notices.length > 1 && <button type="button" className="app-notices-clear" disabled={sweep} onClick={() => setSweep(true)}>{t("notice.closeAll")}</button>}
    {notices.map((notice) => <NoticeCard key={notice.id} notice={notice} sweep={sweep} />)}
    <FlashNotice />
    <RemovalNotice />
    <AnnouncementNotice />
    <CrashPrompt />
    <UpdateNotice />
  </div>;
}
