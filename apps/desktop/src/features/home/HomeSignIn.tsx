import { LoaderCircle, LogIn } from "lucide-react";
import { t } from "../../i18n";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { useSignIn } from "../start/useSignIn";

export function useNoAccount(): boolean {
  const { localPhase, credentialsPresent, mockMode } = usePlaybackEngine();
  return !mockMode && !credentialsPresent
    && (localPhase === "needsLogin" || localPhase === "authenticating" || localPhase === "error");
}

export function HomeSignIn({ className = "feature-actions" }: { className?: string }) {
  const signIn = useSignIn();
  return (
    <div>
      {signIn.error && <p role="alert">{signIn.error}</p>}
      <div className={className}>
        <button type="button" className="primary-button" disabled={signIn.waiting} onClick={signIn.start}>
          {signIn.waiting ? <LoaderCircle className="is-spinning" size={15} /> : <LogIn size={15} />}
          {t(signIn.waiting ? "home.signingIn" : "start.signIn")}
        </button>
        {signIn.waiting && (
          <button type="button" className="text-button home-feature-open" disabled={signIn.cancelling} onClick={signIn.cancel}>
            {t("start.cancel")}
          </button>
        )}
      </div>
    </div>
  );
}
