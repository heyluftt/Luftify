import { useQuery } from "@tanstack/react-query";
import { Search, UserRoundPlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../../../i18n";
import { ProfileAvatar } from "../../listen-together/ProfileAvatar";
import { normalizeFriendCode } from "../friendCode";
import { friendsApi } from "../friendsApi";
import type { FriendsControls, SocialSnapshot } from "../friendsTypes";
import { friendsErrorText } from "../useFriends";

export function AddFriend({ snapshot, controls, disabled, onClose }: { snapshot: SocialSnapshot; controls: FriendsControls; disabled: boolean; onClose: () => void }) {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [code, setCode] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { field.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(input.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [input]);
  const query = useQuery({
    queryKey: ["friends-search", snapshot.me.id, search],
    queryFn: () => friendsApi.search(search),
    enabled: !disabled && search.length >= 2,
    staleTime: 10_000,
    retry: false,
  });
  const busy = disabled || controls.pending;
  return <section className="add-friend" aria-label={t("friendsPage.add")}>
    <div className="add-friend-find">
      <label className="friends-find"><Search size={16} aria-hidden="true" />
        <input ref={field} type="search" value={input} maxLength={32} placeholder={t("friends.searchPlaceholder")} aria-label={t("friends.searchLabel")}
          autoComplete="off" disabled={disabled} onChange={(event) => setInput(event.currentTarget.value)} />
      </label>
      {search.length >= 2 && !disabled && <ul className="add-friend-results" aria-live="polite" aria-busy={query.isFetching}>
        {query.isFetching && <li className="friends-muted">{t("friends.searching")}</li>}
        {query.isError && <li className="friends-inline-error" role="alert">{friendsErrorText(query.error)}</li>}
        {!query.isFetching && query.isSuccess && !query.data.length && <li className="friends-muted">{t("friends.noResults")}</li>}
        {query.data?.map((profile) => {
          const self = profile.id === snapshot.me.id;
          const friend = snapshot.friends.some((entry) => entry.profile.id === profile.id);
          const outgoing = snapshot.outgoingRequests.some((entry) => entry.profile.id === profile.id);
          const incoming = snapshot.incomingRequests.find((entry) => entry.profile.id === profile.id);
          return <li className="news-item" key={profile.id}>
            <ProfileAvatar name={profile.displayName} uri={profile.avatarUri} />
            <span className="news-item-copy"><strong>{profile.displayName}</strong><small><code>{profile.friendCode}</code></small></span>
            {self || friend || outgoing ? <small className="friends-muted">{t(self ? "friends.you" : friend ? "friends.alreadyFriend" : "friends.requestSent")}</small>
              : <button type="button" className="secondary-button" disabled={controls.pending}
                onClick={() => controls.send({ type: "action", action: incoming ? { type: "respondRequest", requestId: incoming.id, accept: true } : { type: "request", friendCode: profile.friendCode } })}>
                <UserRoundPlus size={15} aria-hidden="true" />{t(incoming ? "friends.accept" : "friends.add")}
              </button>}
          </li>;
        })}
      </ul>}
    </div>
    <div className="add-friend-code">
      <form onSubmit={(event) => {
        event.preventDefault();
        if (!busy && code.trim()) controls.send({ type: "action", action: { type: "request", friendCode: normalizeFriendCode(code) } }, () => setCode(""));
      }}>
        <label htmlFor="add-friend-code">{t("friendsPage.byCode")}</label>
        <input id="add-friend-code" value={code} maxLength={24} autoComplete="off" spellCheck={false} placeholder={t("friendsPage.codePlaceholder")}
          title={t("friends.directCodeHint")} disabled={busy} onChange={(event) => setCode(event.currentTarget.value.toUpperCase())} />
        <button type="submit" className="secondary-button" disabled={busy || !code.trim()}>{t("friends.add")}</button>
      </form>
      {snapshot.outgoingRequests.length > 0 && <div className="add-friend-sent">
        <small>{t("friends.outgoingCount", { n: snapshot.outgoingRequests.length })}</small>
        <ul>{snapshot.outgoingRequests.map((request) => <li key={request.id}>
          <ProfileAvatar name={request.profile.displayName} uri={request.profile.avatarUri} />
          <span>{request.profile.displayName}</span>
          <button type="button" className="text-button" disabled={busy}
            onClick={() => controls.send({ type: "action", action: { type: "cancelRequest", requestId: request.id } })}>{t("friends.withdraw")}</button>
        </li>)}</ul>
      </div>}
    </div>
    <button type="button" className="icon-button add-friend-close" onClick={onClose} title={t("friendsPage.close")} aria-label={t("friendsPage.close")}>
      <X size={17} aria-hidden="true" />
    </button>
  </section>;
}
