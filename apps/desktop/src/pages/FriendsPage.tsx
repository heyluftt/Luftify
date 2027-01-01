import { Headphones, MessageCircle, RefreshCw, Search, UserRoundPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { t } from "../i18n";
import { Fold } from "../features/friends/Fold";
import { warmTray } from "../features/fx/pins/pinTray";
import { FriendsActivation } from "../features/friends/FriendsActivation";
import { FriendsAway } from "../features/friends/FriendsAway";
import { friendsView } from "../features/friends/friendsView";
import type { FriendsOperation, SocialSnapshot } from "../features/friends/friendsTypes";
import { AddFriend } from "../features/friends/inbox/AddFriend";
import { NewsBar } from "../features/friends/inbox/NewsBar";
import { OwnBar, type OwnPanel } from "../features/friends/own/OwnBar";
import { groupOf } from "../features/friends/rows/friendGroups";
import { ProfileViewHost } from "../features/friends/profile/ProfileViewHost";
import { viewProfile } from "../features/friends/profile/viewedProfile";
import { FriendSections } from "../features/friends/rows/FriendSections";
import { friendsErrorText, useFriends, useFriendsControls } from "../features/friends/useFriends";
import { serverHost } from "../features/listen-together/listenTexts";

const SEARCH_FROM = 5;

function countsText(snapshot: SocialSnapshot, offline: boolean): string {
  if (offline) return t("friends.disconnected");
  const groups = snapshot.friends.map((friend) => groupOf(friend, false));
  const listening = groups.filter((group) => group === "listening").length;
  const online = groups.filter((group) => group !== "offline").length;
  if (!online) return t("friendsPage.quiet");
  const parts = [t("friendsPage.onlineCount", { n: online })];
  if (listening) parts.unshift(listening === 1 ? t("friendsPage.listeningOne") : t("friendsPage.listeningCount", { n: listening }));
  return parts.join(" · ");
}

function aboutFriend(operation: FriendsOperation | undefined) {
  const about = operation?.type === "action" ? operation.action : operation;
  return about && "profileId" in about ? about.profileId : undefined;
}

export function FriendsPage() {
  const query = useFriends();
  const { controls, mutation } = useFriendsControls();
  const location = useLocation();
  const [panel, setPanel] = useState<OwnPanel | null>(null);
  const [news, setNews] = useState<boolean | null>(null);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [focus, setFocus] = useState<{ id: string } | null>(null);
  const [reveal, setReveal] = useState<{ id: string } | null>(null);
  // links from notices
  useEffect(() => {
    const timer = window.setTimeout(warmTray, 1200);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (location.hash === "#luft") setPanel("luft");
    else if (location.hash === "#achievements") setPanel("medals");
    else if (location.hash === "#devices") setPanel("devices");
    else if (location.hash === "#invitations" || location.hash === "#playlist-shares") setNews(true);
  }, [location.hash, location.key]);

  const status = query.data;
  const snapshot = status?.snapshot;
  const offline = status?.connection !== "online";
  const view = friendsView(status);
  const statusError = view === "away" || view === "connecting" ? undefined : friendsErrorText(status?.error);
  const error = mutation.isError ? friendsErrorText(mutation.error) : statusError ?? (query.isError ? t("friends.error.unavailable") : undefined);
  const toTop = () => document.querySelector(".friends-page")?.scrollIntoView({ block: "start" });
  const openPanel = (next: OwnPanel | null) => { mutation.reset(); setFocus(null); setPanel(next); };
  const failed = mutation.isError ? { id: aboutFriend(mutation.variables), text: friendsErrorText(mutation.error) } : undefined;

  return <div className="page friends-page">
    <div className="friends-wrap">
      <header className="friends-head">
        <div className="friends-head-title">
          <h1>{t("friends.title")}</h1>
          {status && snapshot && <p title={serverHost(status.serverUrl)}>{countsText(snapshot, offline)}</p>}
        </div>
        {snapshot && (snapshot.friends.length >= SEARCH_FROM || search) && <label className="friends-find"><Search size={15} aria-hidden="true" />
          <input type="search" value={search} maxLength={32} placeholder={t("friends.filterName")} aria-label={t("friends.filterName")}
            onChange={(event) => setSearch(event.currentTarget.value)} />
        </label>}
        {snapshot && <button type="button" className="primary-button" aria-expanded={adding} aria-controls="add-friend"
          onClick={() => { mutation.reset(); setAdding(!adding); }}><UserRoundPlus size={16} aria-hidden="true" />{t("friendsPage.add")}</button>}
        <Link className="icon-button" to="/messages" title={t("chat.title")} aria-label={t("chat.title")}><MessageCircle size={18} aria-hidden="true" /></Link>
        <Link className="icon-button" to="/listen" title={t("nav.listenTogether")} aria-label={t("nav.listenTogether")}><Headphones size={18} aria-hidden="true" /></Link>
        {status && snapshot && <button type="button" className="icon-button" disabled={query.isFetching || controls.pending}
          onClick={() => { if (query.isError) void query.refetch(); else controls.send({ type: "refresh" }); }}
          title={t("friends.refresh")} aria-label={t("friends.refresh")}><RefreshCw size={16} aria-hidden="true" /></button>}
      </header>
      {error && <p className="friends-feedback" role="alert">{error}</p>}
      {mutation.isSuccess && mutation.variables?.type === "invite" && <p className="friends-feedback" data-success="true" role="status">{t("friends.inviteSent")}</p>}
      {snapshot && <ProfileViewHost snapshot={snapshot} offline={offline} />}
      {query.isPending && <p className="friends-muted" role="status">{t("friends.loading")}</p>}
      {status && view === "signUp" && <FriendsActivation status={status} controls={controls} />}
      {(view === "away" || view === "connecting") && <FriendsAway connecting={view === "connecting"} />}
      {status && snapshot && <>
        <OwnBar snapshot={snapshot} controls={controls} offline={offline} panel={panel} onPanel={openPanel} focus={focus}
          onOpenFriend={(id) => { setPanel(null); setSearch(""); setReveal({ id }); }} onProfile={() => viewProfile(snapshot.me.id)} />
        <Fold open={adding} id="add-friend">
          <AddFriend snapshot={snapshot} controls={controls} disabled={offline} onClose={() => setAdding(false)} />
        </Fold>
        <NewsBar snapshot={snapshot} controls={controls} disabled={offline} open={news} onToggle={setNews} />
        <FriendSections snapshot={snapshot} controls={controls} offline={offline} search={search} reveal={reveal}
          failed={failed}
          onAdd={() => { setAdding(true); toTop(); }}
          onManage={(id) => { openPanel("luft"); setFocus({ id }); toTop(); }} onProfile={viewProfile}
          onOpened={() => { if (!mutation.isPending) mutation.reset(); }} />
      </>}
    </div>
  </div>;
}
