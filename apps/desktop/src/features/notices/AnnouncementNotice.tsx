import { Megaphone } from "lucide-react";
import { useState } from "react";
import { t } from "../../i18n";
import { useFriends } from "../friends/useFriends";
import { NoticeShell } from "./NoticeShell";

const SEEN_KEY = "luftify.announcement.dismissed";

function dismissed(): string | null {
  try { return window.localStorage.getItem(SEEN_KEY); } catch { return null; }
}

/** Luft's line for everyone; closing it hides this text until a new one comes. */
export function AnnouncementNotice() {
  const text = useFriends().data?.snapshot?.announcement ?? null;
  const [closed, setClosed] = useState(dismissed);
  if (!text || closed === text) return null;
  const close = () => {
    setClosed(text);
    try { window.localStorage.setItem(SEEN_KEY, text); } catch { /* Only a convenience. */ }
  };
  return <NoticeShell kind="announcement" onClose={close}>
    <span className="notice-face" data-symbol="" aria-hidden="true"><Megaphone size={18} /></span>
    <span className="notice-copy"><strong><b>{t("announcement.title")}</b></strong><small>{text}</small></span>
  </NoticeShell>;
}
