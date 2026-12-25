import { Check, Copy, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../../../i18n";
import { isCustomCode } from "../roles";

export function FriendCode({ code }: { code: string }) {
  const [copied, setCopied] = useState<"copied" | "failed" | null>(null);
  useEffect(() => { setCopied(null); }, [code]);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), copied === "copied" ? 1800 : 4000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const custom = isCustomCode(code);
  const label = t(copied === "copied" ? "friends.copied" : copied === "failed" ? "friends.copyFailed" : "friends.copyCode");
  return <button type="button" className="code-chip" data-custom={custom || undefined} data-copied={copied ?? undefined} title={label} aria-label={`${label} ${code}`}
    onClick={async () => { try { await navigator.clipboard.writeText(code); setCopied("copied"); } catch { setCopied("failed"); } }}>
    <small>{custom && <Sparkles size={11} aria-hidden="true" />}{t("friendsPage.yourCode")}</small>
    <strong className={custom ? "role-code" : undefined}>{code}</strong>
    {copied === "copied" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
    {copied === "failed" && <span className="sr-only" role="alert">{t("friends.copyFailed")}</span>}
  </button>;
}
