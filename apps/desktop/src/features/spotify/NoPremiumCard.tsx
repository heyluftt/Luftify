import { Crown } from "lucide-react";

import { t } from "../../i18n";
import { useNoPremium } from "./useNoPremium";

/** home page hint, same look as the recap card */
export function NoPremiumCard() {
  const premium = useNoPremium();
  if (!premium.active) return null;
  return (
    <section className="recap-home-card is-no-premium" aria-labelledby="no-premium-title">
      <span className="recap-home-icon" aria-hidden="true"><Crown size={22} /></span>
      <div className="recap-home-copy">
        <small>{t("premium.home.eyebrow")}</small>
        <h2 id="no-premium-title">{t("premium.home.title")}</h2>
        <p>{t("start.premium.body")}</p>
      </div>
      <div className="recap-home-actions">
        <button type="button" className="secondary-button" disabled={premium.checking} onClick={premium.recheck}>
          {t(premium.checking ? "start.premium.checking" : "start.premium.recheck")}
        </button>
        <button type="button" className="primary-button" onClick={premium.otherAccount}>
          {t("premium.home.otherAccount")}
        </button>
      </div>
    </section>
  );
}
