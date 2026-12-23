import type { ReactNode } from "react";
import { t } from "../../i18n";

export function QueueSection({ compact, title, count, hint, action, children }: {
  compact: boolean;
  title: string;
  count?: string | undefined;
  hint?: boolean | undefined;
  action?: ReactNode;
  children: ReactNode;
}) {
  if (compact) {
    return (
      <>
        <div className="queue-panel-section-head">
          <span title={title}>{title}</span>
          <span className="queue-panel-section-meta">
            {count && <span>{count}</span>}
            {action}
          </span>
        </div>
        {children}
      </>
    );
  }
  return (
    <section className="queue-section">
      <div className="queue-section-head">
        <h2 title={title}>{title}</h2>
        <div className="queue-section-meta">
          {hint && <span className="queue-reorder-hint">{t("queue.dragHint")}</span>}
          {count && <span className="queue-count-badge">{count}</span>}
          {action}
        </div>
      </div>
      {children}
    </section>
  );
}
