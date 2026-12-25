import { BarChart3, ShieldOff } from "lucide-react";
import { Link } from "react-router-dom";
import { StateView } from "../../components/ui/StateView";
import { t } from "../../i18n";

export function AnalyticsLoadingState() {
  return (
    <div className="analytics-loading" aria-label={t("analytics.loading")}>
      <span /><span /><span />
    </div>
  );
}

export function AnalyticsEmptyState() {
  return (
    <StateView icon={BarChart3} title={t("analytics.empty")} />
  );
}

export function AnalyticsDisabledState() {
  return (
    <StateView icon={ShieldOff} title={t("analytics.disabled")}>
      <Link className="secondary-button" to="/settings">{t("nav.settings")}</Link>
    </StateView>
  );
}

export function AnalyticsErrorState({ retry }: { retry: () => void }) {
  return (
    <StateView kind="error" icon={BarChart3} title={t("analytics.unavailable")} onRetry={retry} />
  );
}
