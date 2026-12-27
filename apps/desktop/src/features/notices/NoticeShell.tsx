import { X } from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { t } from "../../i18n";
import { useSwipeAway } from "./useSwipeAway";

export function NoticeShell({ kind, to, ms, round, gone, label, onClose, children, actions }: {
  kind: string;
  to?: string | undefined;
  ms?: number | undefined;
  // ändert sich das, läuft die uhr neu
  round?: string | undefined;
  gone?: boolean | undefined;
  label?: string | undefined;
  onClose: () => void;
  children: ReactNode;
  actions?: ((leave: () => void) => ReactNode) | undefined;
}) {
  const [leaving, setLeaving] = useState(false);
  const leave = () => setLeaving(true);
  useEffect(() => { if (gone) setLeaving(true); }, [gone]);
  const swipe = useSwipeAway(leave);
  return <div className="app-notice-slot" data-leaving={leaving || undefined} inert={leaving}
    onAnimationEnd={(event) => { if (leaving && event.target === event.currentTarget) onClose(); }}>
    <aside className="app-notice" data-kind={kind} role="status" aria-label={label} {...swipe}>
      {to ? <Link className="notice-main" to={to} draggable={false} onClick={leave}>{children}</Link> : <div className="notice-main">{children}</div>}
      <button type="button" className="notice-close" onClick={leave} title={t("update.close")} aria-label={t("update.close")}
        style={ms === undefined ? undefined : { "--notice-ms": `${ms}ms` } as CSSProperties}>
        {ms !== undefined && <svg key={round} viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12.5" pathLength="1"
          onAnimationEnd={(event) => { event.stopPropagation(); leave(); }} /></svg>}
        <X size={14} aria-hidden="true" />
      </button>
      {actions?.(leave)}
    </aside>
  </div>;
}
