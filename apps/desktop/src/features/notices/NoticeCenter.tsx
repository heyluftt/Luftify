import { Bell, BellOff, Settings2, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { t } from "../../i18n";
import { dayLabel, listTime } from "../chat/chatTime";
import { playedAgo } from "../friends/profile/friendsTime";
import { useFriends } from "../friends/useFriends";
import { NoticeActions } from "./NoticeActions";
import { NoticeAside, NoticeCopy, NoticeFace } from "./NoticeBody";
import { unreadCount, useNotices, type NoticeEntry } from "./noticeStore";

const MINUTE = 60_000;
const timeOf = (at: number, age = Date.now() - at) => age < MINUTE ? t("notice.now") : age < 60 * MINUTE ? playedAgo(at) : listTime(at);

export function NoticeCenter() {
  const [view, setView] = useState<"closed" | "open" | "closing">("closed");
  // was beim öffnen neu war, bleibt oben, bis die liste zugeht
  const [since, setSince] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const history = useNotices((state) => state.history);
  const unread = useNotices(unreadCount);
  const markRead = useNotices((state) => state.markRead);
  const quiet = useFriends().data?.snapshot?.options.presenceMode === "busy";
  const open = view === "open";
  const close = () => setView((now) => now === "open" ? "closing" : now);

  useEffect(() => { if (open) markRead(); }, [open, markRead, history.length]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) close(); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { close(); bell.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);

  const toggle = () => {
    if (open) return close();
    setSince(useNotices.getState().readAtMs);
    setView("open");
  };
  const newest = history[0]?.atMs ?? 0;
  const label = unread ? t("notice.centerUnread", { n: unread }) : t("notice.center");
  return <div className="topbar-history notice-center" ref={root}>
    <button type="button" ref={bell} aria-haspopup="dialog" aria-expanded={open} aria-label={label} title={label} onClick={toggle}>
      <span key={newest} className="notice-bell" data-ring={(unread > 0 && Date.now() - newest < 3_000) || undefined}>{quiet ? <BellOff size={17} /> : <Bell size={17} />}</span>
      {unread > 0 && <span key={`n${unread}`} className="notice-center-count" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
    </button>
    {view !== "closed" && <section className="notice-center-panel" role="dialog" aria-label={t("notice.center")} data-closing={view === "closing" || undefined}
      onAnimationEnd={(event) => { if (view === "closing" && event.target === event.currentTarget) setView("closed"); }}>
      <NoticeList history={history} since={since} quiet={quiet} onClose={close} />
    </section>}
  </div>;
}

function NoticeList({ history, since, quiet, onClose }: { history: NoticeEntry[]; since: number; quiet: boolean; onClose: () => void }) {
  const clear = useNotices((state) => state.clearHistory);
  const [clearing, setClearing] = useState(false);
  const groups: { label: string; fresh: boolean; entries: NoticeEntry[] }[] = [];
  for (const entry of history) {
    const fresh = entry.atMs > since && !entry.seen;
    const label = fresh ? t("notice.new") : dayLabel(entry.atMs);
    const group = groups.find((one) => one.label === label);
    if (group) group.entries.push(entry); else groups.push({ label, fresh, entries: [entry] });
  }
  groups.sort((a, b) => Number(b.fresh) - Number(a.fresh));
  let place = 0;
  return <>
    <header>
      <h2>{t("notice.center")}</h2>
      {history.length > 0 && <button type="button" className="text-button" disabled={clearing} onClick={() => setClearing(true)}>{t("notice.clear")}</button>}
      <Link className="icon-button" to="/settings?focus=notifications" onClick={onClose}
        title={t("settingsUi.nav.notifications")} aria-label={t("settingsUi.nav.notifications")}><Settings2 size={16} aria-hidden="true" /></Link>
    </header>
    {quiet && <p className="notice-center-quiet"><BellOff size={13} aria-hidden="true" />{t("notice.quiet")}</p>}
    {history.length
      ? <div className="notice-center-list" data-clearing={clearing || undefined}
        onAnimationEnd={(event) => { if (clearing && event.target === event.currentTarget) { clear(); setClearing(false); } }}>
        {groups.map((group) => <section key={group.label}>
          <h3>{group.label}</h3>
          <ul>{group.entries.map((entry) => <NoticeRow key={entry.id} entry={entry} fresh={group.fresh} index={place++} onOpen={onClose} />)}</ul>
        </section>)}
      </div>
      : <div className="notice-center-empty"><Bell size={26} strokeWidth={1.5} aria-hidden="true" /><p>{t("notice.empty")}</p></div>}
  </>;
}

function NoticeRow({ entry, fresh, index, onOpen }: { entry: NoticeEntry; fresh: boolean; index: number; onOpen: () => void }) {
  const remove = useNotices((state) => state.remove);
  const [leaving, setLeaving] = useState(false);
  const over = Boolean(entry.untilMs && entry.untilMs < Date.now());
  const action = over ? undefined : entry.action;
  const ask = over || entry.ask?.type === "chat" ? undefined : entry.ask;
  const body = <>
    <NoticeFace notice={entry} />
    <NoticeCopy notice={entry} time={timeOf(entry.atMs)} />
    <NoticeAside notice={entry} />
  </>;
  return <li data-kind={entry.kind} data-new={fresh || undefined} data-leaving={leaving || undefined} style={{ "--n": Math.min(index, 8) } as CSSProperties}
    onAnimationEnd={(event) => { if (leaving && event.target === event.currentTarget) remove(entry.id); }}>
    <div className="notice-row">
      {action ? <Link className="notice-main" to={action.to} onClick={onOpen}>{body}</Link> : <div className="notice-main">{body}</div>}
      <button type="button" className="notice-close" onClick={() => setLeaving(true)} title={t("notice.remove")} aria-label={t("notice.remove")}><X size={14} aria-hidden="true" /></button>
      {ask && <NoticeActions ask={ask} name={entry.person?.name ?? ""} onDone={(left) => { if (left) onOpen(); }} />}
    </div>
  </li>;
}
