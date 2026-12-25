import { UserRoundPlus, Users } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { StateView } from "../../../components/ui/StateView";
import { t, type MessageKey } from "../../../i18n";
import { motionLevel } from "../../motion/motionLevel";
import type { FriendsControls, SocialSnapshot } from "../friendsTypes";
import { FriendRow } from "./FriendRow";
import { GROUPS, compactOffline, groupFriends, type FriendGroup } from "./friendGroups";
import { useFlip } from "./useFlip";

const TITLES: Record<FriendGroup, MessageKey> = { listening: "friends.listening", online: "friends.online", offline: "friendsPage.offline" };
const FEW = 4;

export function FriendSections({ snapshot, controls, offline, search, error, reveal, onAdd, onManage }: {
  snapshot: SocialSnapshot;
  controls: FriendsControls;
  offline: boolean;
  search: string;
  error: string | undefined;
  reveal: { id: string } | null;
  onAdd: () => void;
  onManage: (profileId: string) => void;
}) {
  const { friends } = snapshot;
  const groups = groupFriends(friends, offline, search);
  const compact = compactOffline(groups);
  const roomy = friends.length <= FEW;
  const [open, setOpen] = useState<string | null>(() => roomy ? GROUPS.flatMap((key) => groups[key])[0]?.profile.id ?? null : null);
  const root = useRef<HTMLDivElement>(null);
  useFlip(root, `${GROUPS.map((key) => groups[key].map((friend) => friend.profile.id).join(",")).join("|")}${compact ? "/c" : ""}/${open ?? ""}`);

  const show = (id: string) => {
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
    const toggles = Array.from(root.current?.querySelectorAll<HTMLElement>(".friend-row-toggle") ?? []);
    const next = toggles[toggles.indexOf(target) + (event.key === "ArrowDown" ? 1 : -1)];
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
  const rows = GROUPS.flatMap((key) => !groups[key].length ? [] : [
    <h2 key={`group-${key}`} className="friend-group" data-flip={`group-${key}`} data-group={key}>
      <i aria-hidden="true" />{t(TITLES[key])}<small>{groups[key].length}</small>
    </h2>,
    ...groups[key].map((friend) => ({ friend, key })),
  ]);
  let index = 0;
  return <div className="friend-rows" ref={root} data-roomy={roomy || undefined} onKeyDown={onKeyDown}>
    {!rows.length && <p className="friends-muted">{t("friends.noMatch")}</p>}
    {rows.map((row) => "friend" in row ? <FriendRow key={row.friend.profile.id} friend={row.friend} me={snapshot.me} group={row.key} index={index++}
      open={open === row.friend.profile.id} compact={compact && row.key === "offline"} roomy={roomy} controls={controls} offline={offline}
      error={open === row.friend.profile.id ? error : undefined}
      onToggle={() => open === row.friend.profile.id ? setOpen(null) : show(row.friend.profile.id)} onManage={() => onManage(row.friend.profile.id)} /> : row)}
    {roomy && !search.trim() && <button type="button" className="friend-add-row" onClick={onAdd}>
      <UserRoundPlus size={18} aria-hidden="true" />{t("friendsPage.add")}
    </button>}
  </div>;
}
