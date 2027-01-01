import { Check, CircleAlert } from "lucide-react";
import { closeFlash, useFlash } from "./flash";
import { NoticeShell } from "./NoticeShell";

const SHOWN_MS = { done: 3_000, error: 7_000 };

export function FlashNotice() {
  const flash = useFlash((state) => state.flash);
  if (!flash) return null;
  const Icon = flash.tone === "done" ? Check : CircleAlert;
  return <NoticeShell key={flash.id} kind={flash.tone === "done" ? "playlist" : "report"} ms={SHOWN_MS[flash.tone]} onClose={() => closeFlash(flash.id)}>
    <span className="notice-face" data-symbol="" aria-hidden="true"><Icon size={18} /></span>
    <span className="notice-copy">
      <strong><b>{flash.title}</b></strong>
      {flash.text && <small>{flash.text}</small>}
    </span>
  </NoticeShell>;
}
