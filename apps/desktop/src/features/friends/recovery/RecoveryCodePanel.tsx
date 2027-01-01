import { useMutation } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../../../i18n";
import { friendsApi } from "../friendsApi";
import { friendsErrorText, useFriendsControls } from "../useFriends";
import { RestoreForm } from "./RestoreForm";

export function RecoveryCodePanel({ profileId, offline }: { profileId: string; offline: boolean }) {
  const { controls, mutation } = useFriendsControls();
  const [code, setCode] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [copied, setCopied] = useState(false);
  // secret, dont keep it on screen
  useEffect(() => { setCode(null); setConfirm(false); }, [profileId]);
  useEffect(() => { if (!copied) return; const timer = window.setTimeout(() => setCopied(false), 1600); return () => window.clearTimeout(timer); }, [copied]);
  const load = useMutation({
    mutationFn: friendsApi.recoveryCode,
    onSuccess: (value) => { setCode(value); setConfirm(false); },
  });
  const error = load.isError ? friendsErrorText(load.error) : mutation.isError ? friendsErrorText(mutation.error) : undefined;
  const restored = mutation.isSuccess && mutation.variables?.type === "restore";

  return <section className="device-tile" aria-labelledby="recovery-title">
    <div className="device-tile-head">
      <div><strong id="recovery-title">{t("recovery.title")}</strong><small>{t("recovery.hint")}</small></div>
      {code
        ? <button type="button" className="secondary-button" onClick={() => { setCode(null); setConfirm(false); }}>{t("recovery.hide")}</button>
        : <button type="button" className="secondary-button" disabled={offline || load.isPending} onClick={() => load.mutate(false)}>{t("recovery.show")}</button>}
    </div>
    {code && <>
      <output className="recovery-code" aria-label={t("recovery.code")}>{code}</output>
      {confirm ? <div className="recovery-confirm" role="group" aria-label={t("recovery.renew")}>
        <p>{t("recovery.renewConfirm")}</p>
        <div><button type="button" className="secondary-button" disabled={load.isPending} onClick={() => setConfirm(false)}>{t("recovery.cancel")}</button>
          <button type="button" className="secondary-button danger" disabled={offline || load.isPending} onClick={() => load.mutate(true)}>{t("recovery.confirm")}</button></div>
      </div> : <div className="recovery-actions">
        <button type="button" className="secondary-button" onClick={() => { void navigator.clipboard.writeText(code).then(() => setCopied(true)); }}>
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}{t(copied ? "recovery.copied" : "recovery.copy")}
        </button>
        <button type="button" className="text-button" disabled={offline || load.isPending} onClick={() => setConfirm(true)}>{t("recovery.renew")}</button>
      </div>}
    </>}
    {restoring
      ? <RestoreForm pending={controls.pending} warning onCancel={() => { setRestoring(false); mutation.reset(); }}
        onRestore={(value) => controls.send({ type: "restore", code: value }, () => { setRestoring(false); setCode(null); })} />
      : <button type="button" className="text-button recovery-switch" disabled={offline} onClick={() => { setRestoring(true); load.reset(); }}>{t("recovery.restoreOther")}</button>}
    {restored && <p className="device-tile-note" role="status">{t("recovery.restored")}</p>}
    {error && <p className="recovery-error" role="alert">{error}</p>}
  </section>;
}
