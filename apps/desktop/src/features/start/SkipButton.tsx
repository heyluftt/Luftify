import { useEffect, useState } from "react";
import { t } from "../../i18n";

/** Skipping the setup asks twice; without an answer the question goes away. */
export function SkipButton({ className, onSkip }: { className: string; onSkip: () => void }) {
  const [asking, setAsking] = useState<0 | 1 | 2>(0);
  useEffect(() => {
    if (asking === 0) return;
    const timer = window.setTimeout(() => setAsking(0), 6_000);
    return () => window.clearTimeout(timer);
  }, [asking]);
  return (
    <button
      type="button"
      className={className}
      title={t("start.skipTitle")}
      onClick={() => { if (asking === 2) onSkip(); else setAsking(asking === 0 ? 1 : 2); }}
    >
      {t(asking === 0 ? "start.skip" : asking === 1 ? "start.skipSure" : "start.skipReally")}
    </button>
  );
}
