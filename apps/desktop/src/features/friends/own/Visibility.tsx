import { t, type MessageKey } from "../../../i18n";
import type { FriendsControls, PresenceMode, SocialOptions, SocialSnapshot } from "../friendsTypes";

type Option = "discoverable" | "shareOnline" | "shareListening" | "allowInvites";
const OPTIONS: { key: Option; title: MessageKey; hint: MessageKey }[] = [
  { key: "shareOnline", title: "friends.option.online", hint: "friends.option.onlineHint" },
  { key: "shareListening", title: "friends.option.listening", hint: "friends.option.listeningHint" },
  { key: "allowInvites", title: "friends.option.invites", hint: "friends.option.invitesHint" },
  { key: "discoverable", title: "friends.option.discoverable", hint: "friends.option.discoverableHint" },
];

export const PRESENCE_MODES: { mode: PresenceMode; label: MessageKey; hint: MessageKey; dot: string }[] = [
  { mode: "auto", label: "activity.mode.auto", hint: "activity.mode.autoHint", dot: "online" },
  { mode: "away", label: "activity.away", hint: "activity.mode.awayHint", dot: "away" },
  { mode: "busy", label: "activity.busy", hint: "activity.mode.busyHint", dot: "busy" },
  { mode: "invisible", label: "activity.mode.invisible", hint: "activity.mode.invisibleHint", dot: "offline" },
];
export const presenceOf = (options: SocialOptions) =>
  PRESENCE_MODES.find((entry) => entry.mode === (options.presenceMode ?? "auto")) ?? PRESENCE_MODES[0]!;

export function Visibility({ snapshot, controls, disabled }: { snapshot: SocialSnapshot; controls: FriendsControls; disabled: boolean }) {
  const { options } = snapshot;
  const busy = disabled || controls.pending;
  const current = presenceOf(options);
  const update = (change: Partial<SocialOptions>) => controls.send({ type: "action", action: { type: "updateOptions", options: { ...options, ...change } } });
  return <section className="visibility" aria-label={t("friends.optionsTitle")}>
    <div className="visibility-status">
      <div className="presence-modes" role="radiogroup" aria-label={t("activity.mode.label")}>
        {PRESENCE_MODES.map((entry) => <button key={entry.mode} type="button" role="radio" aria-checked={entry.mode === current.mode} disabled={busy}
          onClick={() => { if (entry.mode !== current.mode) update({ presenceMode: entry.mode }); }}>
          <i data-activity={entry.dot} aria-hidden="true" />{t(entry.label)}
        </button>)}
      </div>
      <small>{t(current.hint)}</small>
    </div>
    <div className="visibility-options">
      {OPTIONS.map((option) => <label key={option.key} className="visibility-option">
        <span><strong>{t(option.title)}</strong><small>{t(option.hint)}</small></span>
        <span className="switch"><input type="checkbox" checked={options[option.key]} disabled={busy}
          onChange={(event) => update({ [option.key]: event.currentTarget.checked })} /><span /></span>
      </label>)}
    </div>
    <p className="visibility-note">{t("friends.optionsHint")}</p>
    {snapshot.blocked.length > 0 && <details className="visibility-blocked">
      <summary>{t("friends.blockedCount", { n: snapshot.blocked.length })}</summary>
      <ul>{snapshot.blocked.map((profile) => <li key={profile.id}>
        <span>{profile.displayName}<code>{profile.friendCode}</code></span>
        <button type="button" className="text-button" disabled={busy}
          onClick={() => controls.send({ type: "action", action: { type: "unblock", profileId: profile.id } })}>{t("friends.unblock")}</button>
      </li>)}</ul>
    </details>}
  </section>;
}
