import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight } from "lucide-react";
import { SidebarBrandMark } from "../../../components/sidebar/SidebarBrandMark";
import { t } from "../../../i18n";
import type { LibrespotStatus } from "../../../types/tauri";
import { LIBRESPOT_STATUS_QUERY_KEY } from "../../playback/usePlaybackEngine";
import { useNoPremium } from "../../spotify/useNoPremium";

export function StepPremium({ onLater }: { onLater: () => void }) {
  const client = useQueryClient();
  const premium = useNoPremium();
  const otherAccount = () => {
    // bound profiles switch in the settings
    if (client.getQueryData<LibrespotStatus>(LIBRESPOT_STATUS_QUERY_KEY)?.bound !== false) onLater();
    premium.otherAccount();
  };
  return <>
    <span className="start-mark"><SidebarBrandMark /></span>
    <h1 id="start-title" tabIndex={-1}>{t("start.premium.title")}</h1>
    <p>{t("start.premium.body")}</p>
    <div className="start-actions">
      <button type="button" className="start-main" data-first onClick={otherAccount}>
        <ArrowLeftRight size={17} aria-hidden="true" />{t("start.premium.otherAccount")}
      </button>
      <button type="button" className="start-second" disabled={premium.checking} onClick={premium.recheck}>
        {t(premium.checking ? "start.premium.checking" : "start.premium.recheck")}
      </button>
      <button type="button" className="start-quiet" onClick={onLater}>{t("start.later")}</button>
    </div>
    {premium.account && <small>{t("start.premium.account", { name: premium.account })}</small>}
  </>;
}
