import { RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { t } from "../../i18n";
import type { FriendEntry } from "../friends/friendsTypes";
import { activityOf } from "../friends/profile/friendStatus";
import { conversationKey, type ChatAccount, type ChatConversation } from "./chatApi";
import { ChatAvatar } from "./ChatAvatar";
import { useChatDrafts } from "./chatDrafts";
import { messagePreview } from "./chatPreview";
import { listTime } from "./chatTime";
import { useTypingPeers } from "./useChatTyping";

export function ChatConversationList({ account, chats, friends, online, selected, failed, onRetry }: {
  account: ChatAccount; chats: ChatConversation[]; friends: FriendEntry[]; online: boolean;
  selected?: string | undefined; failed: boolean; onRetry: () => void;
}) {
  const [search, setSearch] = useState("");
  const typing = useTypingPeers();
  const drafts = useChatDrafts((state) => state.drafts);
  const wanted = search.trim().toLocaleLowerCase();
  const shown = chats.filter(({ profile }) => profile.displayName.toLocaleLowerCase().includes(wanted));
  return <aside className="chat-conversations" aria-label={t("chat.title")}>
    <header className="chat-conversations-heading">
      <h1>{t("chat.title")}</h1>
      <label className="chat-search"><Search size={15} aria-hidden="true" /><input type="search" value={search} maxLength={64}
        placeholder={t("chat.search")} aria-label={t("chat.search")} onChange={(event) => setSearch(event.currentTarget.value)} /></label>
    </header>
    {failed && <div className="chat-error"><span>{t("chat.loadFailed")}</span><button type="button" className="icon-button"
      title={t("chat.retry")} aria-label={t("chat.retry")} onClick={onRetry}><RotateCcw size={16} /></button></div>}
    <nav className="chat-conversation-list">
      {shown.map((chat) => {
        const friend = friends.find((entry) => entry.profile.id === chat.profile.id);
        const draft = chat.profile.id !== selected && drafts[conversationKey(account, chat.profile.id)]?.trim();
        return <ConversationRow key={chat.profile.id} chat={chat} friend={friend} me={account.profileId} offline={!online}
          typing={typing.has(chat.profile.id)} draft={draft || undefined} />;
      })}
      {!shown.length && <div className="chat-empty"><span>{t(search ? "chat.noMatch" : "chat.noFriends")}</span>
        {!search && <Link to="/friends" className="secondary-button">{t("nav.friends")}</Link>}</div>}
    </nav>
  </aside>;
}

function ConversationRow({ chat, friend, me, offline, typing, draft }: {
  chat: ChatConversation; friend: FriendEntry | undefined; me: string; offline: boolean; typing: boolean; draft: string | undefined;
}) {
  const last = chat.lastMessage;
  const playing = friend?.presence.isPlaying && !offline ? friend.presence.track : null;
  const activity = friend ? activityOf(friend, offline) : "offline";
  const line = typing ? { kind: "typing", text: t("chat.typing") }
    : draft ? { kind: "draft", text: draft.replace(/\s+/g, " ") }
      : last ? { kind: "message", text: `${last.senderId === me ? `${t("chat.you")}: ` : ""}${messagePreview(last.body)}` }
        : playing ? { kind: "playing", text: `♪ ${[playing.title, playing.artists?.[0]].filter(Boolean).join(" · ")}` }
          : { kind: "status", text: t(activity === "offline" ? "chat.away" : "chat.online") };
  return <NavLink to={`/messages/${chat.profile.id}`} className={({ isActive }) => `chat-conversation${isActive ? " active" : ""}`}
    data-unread={chat.unread > 0 || undefined}>
    <span className="chat-conversation-avatar" data-activity={activity}><ChatAvatar profile={chat.profile} size="md" /><i aria-hidden="true" /></span>
    <span className="chat-conversation-copy">
      <span><strong>{chat.profile.displayName}</strong>{last && <time>{listTime(last.createdAtMs)}</time>}</span>
      <span>
        <small data-kind={line.kind}>{line.kind === "draft" && <b>{t("chat.draft")}: </b>}{line.text}</small>
        {chat.unread > 0 && <i aria-label={t("chat.unread", { n: chat.unread })}>{chat.unread > 99 ? "99+" : chat.unread}</i>}
      </span>
    </span>
  </NavLink>;
}
