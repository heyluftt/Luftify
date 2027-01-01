import { CloudOff, LoaderCircle } from "lucide-react";
import { t } from "../../i18n";
import { useFriendsControls } from "./useFriends";

export function FriendsAway({ connecting }: { connecting: boolean }) {
  const { controls } = useFriendsControls();
  const busy = connecting || controls.pending;
  return <section className="friends-away" role="status">
    <span className="friends-away-icon" aria-hidden="true">
      {busy ? <LoaderCircle className="is-spinning" size={20} /> : <CloudOff size={20} />}
    </span>
    <div className="friends-away-copy">
      <strong>{t(busy ? "friendsPage.connecting" : "friendsPage.away")}</strong>
      <span>{t("friendsPage.profileSafe")}</span>
    </div>
    {!connecting && <button type="button" className="secondary-button" disabled={busy}
      onClick={() => controls.send({ type: "refresh" })}>{t("action.retry")}</button>}
  </section>;
}
