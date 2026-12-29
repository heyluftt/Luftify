import { Check, Copy, LoaderCircle, RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SidebarBrandMark } from "../../../components/sidebar/SidebarBrandMark";
import { t } from "../../../i18n";
import type { SignIn } from "../useSignIn";

export function StepWaiting({ signIn }: { signIn: SignIn }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2_000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const cancel = useRef(signIn.cancel);
  cancel.current = signIn.cancel;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") cancel.current(); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return <>
    <span className="start-mark"><SidebarBrandMark /></span>
    <h1 id="start-title" tabIndex={-1}>{t(signIn.connecting ? "start.connecting" : "start.browser")}</h1>
    <p role="status">{t(signIn.connecting ? "start.connectingHint" : "start.browserHint")}</p>
    <div className="start-actions">
      {signIn.connecting
        ? <LoaderCircle className="is-spinning" size={22} aria-hidden="true" />
        : <>
          <button type="button" className="start-second" onClick={signIn.reopen}><RotateCw size={16} aria-hidden="true" />{t("start.reopen")}</button>
          <button type="button" className="start-second" onClick={() => void signIn.copyLink().then(setCopied)}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            {t(copied ? "start.copied" : "start.copyLink")}
          </button>
        </>}
      <button type="button" className="start-quiet" disabled={signIn.cancelling} onClick={signIn.cancel}>{t("start.cancel")}</button>
    </div>
  </>;
}
