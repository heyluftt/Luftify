import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { appLanguage, t, type MessageKey } from "../../../i18n";
import type { FriendsControls, ServerSettings } from "../friendsTypes";
import { ActionError } from "./ActionError";
import { ADMIN_QUERY_KEY, type AdminOverview } from "./adminApi";

const MAX_ANNOUNCEMENT = 200;
const HOUR_MS = 3_600_000;
const LASTS = [["open", null], ["hour", 1], ["day", 24], ["week", 168]] as const;
const until = new Intl.DateTimeFormat(appLanguage(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Sign-ups and the line every app shows. */
export function LuftSwitches({ settings, controls, disabled }: { settings: ServerSettings; controls: FriendsControls; disabled: boolean }) {
  const client = useQueryClient();
  const live = settings.announcement ?? null;
  const [text, setText] = useState("");
  const [lasts, setLasts] = useState<(typeof LASTS)[number][0]>("day");
  const [editing, setEditing] = useState(false);
  const busy = disabled || controls.pending;
  const close = () => { setEditing(false); setText(""); setLasts("day"); };
  // straight into the cache, or the next click would send the old line again
  const save = (next: ServerSettings, done?: () => void) => controls.send({ type: "action", action: { type: "setServerSettings", settings: next } }, () => {
    client.setQueryData<AdminOverview>(ADMIN_QUERY_KEY, (admin) => admin?.server && { ...admin, server: { ...admin.server, settings: next } });
    done?.();
  });
  const publish = () => {
    const hours = LASTS.find(([key]) => key === lasts)![1];
    save({ ...settings, announcement: text.trim(), announcementUntilMs: hours ? Date.now() + hours * HOUR_MS : null }, close);
  };

  return <section className="luft-card" id="luft-switches" aria-labelledby="luft-announcement-title">
    <h3 id="luft-announcement-title">{t("luftAdmin.announcement")}</h3>
    {live && !editing ? <div className="luft-live">
      <p>{live}</p>
      <small>{settings.announcementUntilMs ? t("luftAdmin.announcementUntil", { when: until.format(settings.announcementUntilMs) }) : t("luftAdmin.announcementOpen")}</small>
      <div className="luft-buttons">
        <button type="button" className="text-button" disabled={busy} onClick={() => { setText(live); setLasts(settings.announcementUntilMs ? "day" : "open"); setEditing(true); }}>{t("luftAdmin.announcementEdit")}</button>
        <button type="button" className="text-button danger" disabled={busy} onClick={() => save({ ...settings, announcement: null, announcementUntilMs: null })}>{t("luftAdmin.announcementRemove")}</button>
      </div>
    </div> : <form className="luft-announce" onSubmit={(event) => { event.preventDefault(); if (text.trim() && !busy) publish(); }}>
      <textarea value={text} autoFocus={editing} maxLength={MAX_ANNOUNCEMENT} rows={2} disabled={busy} placeholder={t("luftAdmin.announcementPlaceholder")}
        aria-label={t("luftAdmin.announcement")} onChange={(event) => setText(event.currentTarget.value.replace(/\s/g, " "))} />
      {(text.trim() || editing) && <>
        <div className="luft-pills" role="radiogroup" aria-label={t("luftAdmin.lasts")}>{LASTS.map(([key]) => <button key={key} type="button" role="radio"
          aria-checked={lasts === key} onClick={() => setLasts(key)}>{t(`luftAdmin.lasts.${key}` as MessageKey)}</button>)}</div>
        <div className="luft-buttons">
          {editing && <button type="button" className="text-button" onClick={close}>{t("friends.cancel")}</button>}
          <button type="submit" className="primary-button" disabled={busy || !text.trim()}>{t("luftAdmin.announcementSend")}</button>
        </div>
      </>}
    </form>}
    <ActionError of={["setServerSettings"]} />
    <label className="luft-switch" title={t("luftAdmin.signupsHint")}>
      <span><strong>{t("luftAdmin.signups")}</strong><small>{t(settings.signupsOpen ? "luftAdmin.signupsOpen" : "luftAdmin.signupsClosed")}</small></span>
      <span className="switch"><input type="checkbox" checked={settings.signupsOpen} disabled={busy}
        onChange={(event) => save({ ...settings, signupsOpen: event.currentTarget.checked })} /><span /></span>
    </label>
  </section>;
}
