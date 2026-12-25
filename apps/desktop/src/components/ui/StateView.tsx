import { LoaderCircle, RefreshCw, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "../../i18n";

interface StateViewProps {
  title: string;
  detail?: string | undefined;
  icon?: LucideIcon | undefined;
  kind?: "empty" | "error" | "loading";
  compact?: boolean;
  className?: string;
  onRetry?: (() => void) | undefined;
  children?: ReactNode;
}

export function StateView({ title, detail, icon, kind = "empty", compact = false, className, onRetry, children }: StateViewProps) {
  const Icon = kind === "loading" ? LoaderCircle : icon;
  const Title = compact ? "strong" : "h2";
  return (
    <div
      className={["ds-state", compact ? "is-compact" : "", kind === "loading" ? "is-loading" : "", className ?? ""].filter(Boolean).join(" ")}
      role={kind === "error" ? "alert" : kind === "loading" ? "status" : undefined}
    >
      {Icon && <Icon aria-hidden="true" />}
      <div className="ds-state-copy">
        <Title>{title}</Title>
        {detail && <p>{detail}</p>}
      </div>
      {(onRetry || children) && (
        <div className="ds-state-actions">
          {onRetry && <RetryButton onClick={onRetry} />}
          {children}
        </div>
      )}
    </div>
  );
}

export function RetryButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="secondary-button" disabled={disabled} onClick={onClick}>
      <RefreshCw size={15} aria-hidden="true" />
      {t("action.retry")}
    </button>
  );
}
