import { Pin, UserRoundPlus, Users } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { StateView } from "../../../components/ui/StateView";
import { t, type MessageKey } from "../../../i18n";
import { motionLevel } from "../../motion/motionLevel";
import type { FriendsControls, SocialSnapshot } from "../friendsTypes";
import { FriendRow } from "./FriendRow";
import { SECTIONS, compactOffline, groupFriends, groupOf, moved, type FriendSection } from "./friendGroups";
import { setOrder, setPinned, togglePin, useFriendOrder } from "./friendOrder";
import { useFlip } from "./useFlip";
import { useRowDrag } from "./useRowDrag";

const TITLES: Record<FriendSection, MessageKey> = { pinned: "friendsPage.pinned", listening: "friends.listening", online: "friends.online", offline: "friendsPage.offline" };
const FEW = 4;

export function FriendSections({ snapshot, controls, offline, search, failed, reveal, onAdd, onManage, onProfile, onOpened }: {
  snapshot: SocialSnapshot;
  controls: FriendsControls;
  offline: boolean;
  search: string;
  failed: { id: string | undefined; text: string | undefined } | undefined;
  reveal: { id: string } | null;
  onAdd: () => void;
  onManage: (profileId: string) => void;
  onProfile: (profileId: string) => void;
  onOpened: () => void;
}) {
  const { friends } = snapshot;
  const prefs = useFriendOrder();
  const groups = groupFriends(friends, offline, search, prefs);
  const compact = compactOffline(groups);
  const few = friends.length <= FEW;
  const [open, setOpen] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useFlip(root, `${SECTIONS.map((key) => groups[key].map((friend) => friend.profile.id).join(",")).join("|")}${compact ? "/c" : ""}/${open ?? ""}`);

  const move = (id: string, over: string) => {
    const key = SECTIONS.find((section) => groups[section].some((friend) => friend.profile.id === id));
    const next = key && moved(groups[key].map((friend) => friend.profile.id), id, over);
    if (!next) return;
    if (key === "pinned") setPinned(next);
    else setOrder(SECTIONS.flatMap((section) => section === key ? next : groups[section].map((friend) => friend.profile.id)));
  };
  const sortable = !search.trim();
  const drag = useRowDrag(root, { enabled: sortable, onStart: () => setOpen(null), onMove: move });

  const show = (id: string) => {
    onOpened();
    setOpen(id);
    window.setTimeout(() => root.current?.querySelector(`[data-flip="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: motionLevel() === "full" ? "smooth" : "auto" }), 420);
  };
  useEffect(() => { if (reveal) show(reveal.id); }, [reveal]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (event.key === "Escape" && open && !event.defaultPrevented && !target.closest("input, [role=menu]")) {
      root.current?.querySelector<HTMLElement>(`[data-flip="${CSS.escape(open)}"] .friend-row-toggle`)?.focus();
      setOpen(null);
      return;
    }
    if ((event.key !== "ArrowDown" && event.key !== "ArrowUp") || !target.classList.contains("friend-row-toggle")) return;
    const step = event.key === "ArrowDown" ? 1 : -1;
    if (event.altKey) {
      const row = target.closest<HTMLElement>(".friend-row");
      const mates = Array.from(root.current?.querySelectorAll<HTMLElement>(`.friend-row[data-section="${row?.dataset.section}"]`) ?? []);
      const over = row && mates[mates.indexOf(row) + step];
      if (!sortable || !row || !over) return;
      event.preventDefault();
      move(row.dataset.flip!, over.dataset.flip!);
      return;
    }
    const toggles = Array.from(root.current?.querySelectorAll<HTMLElement>(".friend-row-toggle") ?? []);
    const next = toggles[toggles.indexOf(target) + step];
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  if (!friends.length) {
    return <StateView className="friends-empty" icon={Users} title={t("friends.emptyTitle")} detail={t("friends.emptyHint")}>
      <button type="button" className="primary-button" onClick={onAdd}><UserRoundPlus size={16} aria-hidden="true" />{t("friendsPage.add")}</button>
    </StateView>;
  }
  // one flat list, so a row that changes its group keeps its element
  const rows = SECTIONS.flatMap((key) => !groups[key].length ? [] : [
    <h2 key={`group-${key}`} className="friend-group" data-flip={`group-${key}`} data-group={key}>
      {key === "pinned" ? <Pin size={13} aria-hidden="true" /> : <i aria-hidden="true" />}{t(TITLES[key])}<small>{groups[key].length}</small>
    </h2>,
    ...groups[key].map((friend) => ({ friend, key })),
  ]);
  let index = 0;
  return <div className="friend-rows" ref={root} data-dragging={drag.dragging ? "" : undefined} onKeyDown={onKeyDown} {...drag.handlers}>
    {!rows.length && <p className="friends-muted">{t("friends.noMatch")}</p>}
    {rows.map((row) => "friend" in row ? <FriendRow key={row.friend.profile.id} friend={row.friend} me={snapshot.me} group={groupOf(row.friend, offline)} section={row.key} index={index++}
      open={open === row.friend.profile.id} compact={compact && row.key === "offline"} controls={controls} offline={offline}
      dragging={drag.dragging === row.friend.profile.id} sortable={sortable && groups[row.key].length > 1} onPin={() => togglePin(row.friend.profile.id)}
      error={failed?.id === row.friend.profile.id ? failed.text : undefined}
      onToggle={() => open === row.friend.profile.id ? setOpen(null) : show(row.friend.profile.id)} onManage={() => onManage(row.friend.profile.id)} onProfile={() => onProfile(row.friend.profile.id)} /> : row)}
    {few && !search.trim() && <button type="button" className="friend-add-row" onClick={onAdd}>
      <UserRoundPlus size={18} aria-hidden="true" />{t("friendsPage.add")}
    </button>}
  </div>;
}
