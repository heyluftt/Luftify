import { LogIn } from "lucide-react";
import { SidebarBrandMark } from "../../../components/sidebar/SidebarBrandMark";
import { t } from "../../../i18n";
import type { SignIn } from "../useSignIn";

export function StepWelcome({ signIn, onLater }: { signIn: SignIn; onLater: () => void }) {
  return <>
    <span className="start-mark"><SidebarBrandMark /></span>
    <h1 id="start-title" tabIndex={-1}>{t("start.welcome")}</h1>
    <p>{t("start.tagline")}</p>
    <div className="start-actions">
      <button type="button" className="start-main" data-first onClick={signIn.start}><LogIn size={18} aria-hidden="true" />{t("start.signIn")}</button>
      <button type="button" className="start-quiet" onClick={onLater}>{t("start.later")}</button>
    </div>
    {signIn.error ? <small className="start-error" role="alert">{signIn.error}</small> : <small>{t("start.hint")}</small>}
  </>;
}
