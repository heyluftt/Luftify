import { ChevronDown, MessageCircle, Search, UserRound, X } from "lucide-react";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { t } from "../../../i18n";
import { motionLevel } from "../../motion/motionLevel";
import { matchesEveryWord } from "../../textMatch";
import type { FriendsControls, SocialSnapshot } from "../friendsTypes";
import { friendsSince, playedAgo } from "../profile/friendsTime";
import { Fold } from "../Fold";
import { RoleAvatar } from "../RoleBadge";
import { ActionError } from "./ActionError";
import { compareVersions, megabytes, newestVersion, type AdminUser } from "./adminApi";
import { DAY_MS } from "./adminDays";
import { BadgeChips } from "./BadgeChips";

type Filter = "all" | "online" | "joined" | "outdated" | "suspended";
const FILTERS: Filter[] = ["all", "online", "joined", "outdated", "suspended"];
const SHOWN = 10;
const viewKey = (version: string | null, filter: Filter, query: string) => [version, filter, query].join("|");
const EVERYONE = viewKey(null, "all", "");
type Confirm = "clearProfile" | "suspend" | "resetName" | null;

export function LuftUsers({ users, version, onVersion, snapshot, controls, disabled, focus, onOpen }: {
  users: AdminUser[];
  // picked in the versions card
  version: string | null;
  onVersion: (version: string | null) => void;
  snapshot: SocialSnapshot;
  controls: FriendsControls;
  disabled: boolean;
  focus: { id: string } | null;
  onOpen: (profileId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  // stays listed in the view it was opened in, whatever a reload brings
  const focusId = focus?.id;
  const [open, setOpen] = useState(focusId ? { id: focusId, view: EVERYONE } : null);
  useEffect(() => {
    if (!focusId) return;
    setOpen({ id: focusId, view: EVERYONE });
    setQuery("");
    setFilter("all");
    onVersion(null);
  }, [focus]);
  const deferred = useDeferredValue(query.trim());
  const newest = newestVersion(users);
  const [all, setAll] = useState(false);
  const weekAgo = Date.now() - 7 * DAY_MS;
  const matches: Record<Filter, (user: AdminUser) => boolean> = {
    all: () => true,
    online: (user) => user.online,
    joined: (user) => (user.createdAtMs ?? 0) >= weekAgo,
    outdated: (user) => Boolean(newest && user.appVersion && compareVersions(user.appVersion, newest) < 0),
    suspended: (user) => user.suspended,
  };
  const view = viewKey(version, filter, deferred);
  const found = users
    .filter((user) => open?.id === user.profile.id && open.view === view
      || (version ? user.appVersion === version : matches[filter](user))
        && (!deferred || matchesEveryWord(deferred, user.profile.displayName, user.profile.friendCode)))
    .sort((a, b) => Number(b.online) - Number(a.online) || (b.lastSeenMs ?? 0) - (a.lastSeenMs ?? 0));
  const shown = all ? found : found.filter(({ profile }, index) => index < SHOWN || profile.id === open?.id || profile.id === focusId);

  return <section className="luft-people" aria-labelledby="luft-users-title">
    <div className="luft-people-head">
      <h3 id="luft-users-title">{t("luftAdmin.users")}</h3>
      <label className="friends-find"><Search size={15} aria-hidden="true" />
        <input type="search" value={query} maxLength={40} placeholder={t("luftAdmin.search")} aria-label={t("luftAdmin.search")} onChange={(event) => setQuery(event.currentTarget.value)} />
      </label>
    </div>
    <div className="luft-pills" role="radiogroup" aria-label={t("luftAdmin.users")}>
      {FILTERS.map((key) => ({ key, count: users.filter(matches[key]).length })).filter(({ key, count }) => key === "all" || key === filter || count).map(({ key, count }) => <button key={key} type="button" role="radio"
        aria-checked={!version && filter === key} onClick={() => { onVersion(null); setFilter(key); }}>
        {t(`luftAdmin.filter.${key}`)}<small>{count}</small>
      </button>)}
      {version && <button type="button" role="radio" aria-checked onClick={() => onVersion(null)}>{version}<X size={13} aria-hidden="true" /></button>}
    </div>
    {shown.length ? <ul className="luft-users-list">
      {shown.map((user) => <UserRow key={user.profile.id} user={user} snapshot={snapshot} controls={controls} disabled={disabled}
        outdated={matches.outdated(user)} open={open?.id === user.profile.id} focused={focusId === user.profile.id}
        onToggle={() => setOpen(open?.id === user.profile.id ? null : { id: user.profile.id, view })} onOpen={onOpen} />)}
    </ul> : <p className="friends-muted">{t("luftAdmin.none")}</p>}
    {shown.length < found.length && <button type="button" className="text-button" onClick={() => setAll(true)}>{t("luftAdmin.showAll", { n: found.length })}</button>}
  </section>;
}

function UserRow({ user, snapshot, controls, disabled, outdated, open, focused, onToggle, onOpen }: {
  user: AdminUser;
  snapshot: SocialSnapshot;
  controls: FriendsControls;
  disabled: boolean;
  outdated: boolean;
  open: boolean;
  focused: boolean;
  onToggle: () => void;
  onOpen: (profileId: string) => void;
}) {
  const navigate = useNavigate();
  const row = useRef<HTMLLIElement>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const toRow = () => row.current?.querySelector("button")?.focus({ preventScroll: true });
  useEffect(() => {
    if (!focused) return;
    // the folds need to be open first
    const timer = window.setTimeout(() => {
      row.current?.scrollIntoView({ block: "center", behavior: motionLevel() === "full" ? "smooth" : "auto" });
      toRow();
    }, 560);
    return () => window.clearTimeout(timer);
  }, [focused]);
  const { profile } = user;
  const own = profile.id === snapshot.me.id;
  const friend = snapshot.friends.some((entry) => entry.profile.id === profile.id);
  const luft = profile.roles?.includes("luft");
  const status = user.online ? t(user.listening ? "luftAdmin.listening" : "luftAdmin.online")
    : user.lastSeenMs ? t("luftAdmin.lastSeen", { when: playedAgo(user.lastSeenMs) }) : t("luftAdmin.neverSeen");
  const moderate = (moderation: "clearProfile" | "suspend" | "unsuspend" | "resetName") => controls.send(
    { type: "action", action: { type: "moderate", profileId: profile.id, moderation } },
    () => { setConfirm(null); toRow(); },
  );
  const busy = disabled || controls.pending;

  const facts = [
    user.createdAtMs ? t("luftAdmin.since", { when: friendsSince(user.createdAtMs) }) : null,
    user.friends === 1 ? t("luftAdmin.friendsOne") : t("luftAdmin.friends", { n: user.friends }),
    user.devices ? t("luftAdmin.devices", { n: user.devices + 1 }) : null,
    user.appVersion ? t("luftAdmin.onPc", { v: user.appVersion }) : null,
    user.phoneVersion ? t("luftAdmin.onPhone", { v: user.phoneVersion }) : null,
    user.mediaBytes ? t("luftAdmin.media", { n: megabytes(user.mediaBytes) }) : null,
  ].filter(Boolean).join(" · ");

  return <li ref={row} className="luft-user" data-open={open || undefined} data-suspended={user.suspended || undefined} data-focused={focused || undefined}>
    <button type="button" className="luft-user-main" aria-expanded={open} onClick={() => { if (!open) setConfirm(null); onToggle(); }}>
      <span className="friends-avatar-presence" data-activity={user.online ? "online" : "offline"}>
        <RoleAvatar name={profile.displayName} uri={profile.avatarUri} roles={profile.roles} size="sm" /><i />
      </span>
      <span className="luft-user-copy">
        <strong>{profile.displayName}{own && <em> · {t("friends.you")}</em>}</strong>
        <small data-live={user.listening || undefined}>{status}</small>
      </span>
      {user.suspended ? <span className="luft-tag" data-tone="danger">{t("luftAdmin.suspended")}</span>
        : outdated && <span className="luft-tag" data-tone="warning" title={t("luftAdmin.outdated")}>{user.appVersion}</span>}
      <ChevronDown className="luft-user-chevron" size={16} aria-hidden="true" />
    </button>
    <Fold open={open}><div className="luft-user-detail">
      <p className="luft-user-facts"><span className="friends-mono">{profile.friendCode}</span> · {facts}</p>
      <BadgeChips person={profile} canGive={own || friend} catalog={snapshot.badges ?? []} controls={controls} disabled={disabled} />
      {(friend || !own && !luft) && <div className="luft-buttons">
        {friend && <>
          <button type="button" className="secondary-button" onClick={() => onOpen(profile.id)}><UserRound size={15} aria-hidden="true" />{t("luftAdmin.openProfile")}</button>
          <button type="button" className="secondary-button" onClick={() => navigate(`/messages/${profile.id}`)}><MessageCircle size={15} aria-hidden="true" />{t("luftAdmin.write")}</button>
        </>}
        {!own && !luft && <span className="luft-moderation">
          <button type="button" className="text-button" disabled={busy} onClick={() => setConfirm("resetName")}>{t("luftAdmin.resetName")}</button>
          <button type="button" className="text-button" disabled={busy} onClick={() => setConfirm("clearProfile")}>{t("luftAdmin.clear")}</button>
          {user.suspended
            ? <button type="button" className="text-button" disabled={busy} onClick={() => moderate("unsuspend")}>{t("luftAdmin.unsuspend")}</button>
            : <button type="button" className="text-button danger" disabled={busy} onClick={() => setConfirm("suspend")}>{t("luftAdmin.suspend")}</button>}
        </span>}
      </div>}
      {confirm && <div className="friends-confirm" role="group" aria-label={t("friends.confirmAction")}>
        <p>{t(confirm === "suspend" ? "luftAdmin.suspendConfirm" : confirm === "resetName" ? "luftAdmin.resetNameConfirm" : "luftAdmin.clearConfirm", { name: profile.displayName })}</p>
        <div><button type="button" className="secondary-button" disabled={busy} onClick={() => { setConfirm(null); toRow(); }}>{t("friends.cancel")}</button>
          <button type="button" className="secondary-button danger" disabled={busy} onClick={() => moderate(confirm)}>{t("luftAdmin.confirm")}</button></div>
      </div>}
      <ActionError of={["moderate", "setRole", "setBadge"]} person={profile.id} />
    </div></Fold>
  </li>;
}
