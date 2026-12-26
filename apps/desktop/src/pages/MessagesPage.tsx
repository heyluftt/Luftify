import { Link, useParams } from "react-router-dom";
import { t } from "../i18n";
import { ChatConversationList } from "../features/chat/ChatConversationList";
import { ChatThread } from "../features/chat/ChatThread";
import { ChatUnselected } from "../features/chat/ChatUnselected";
import { useChatAccount, useChatInbox } from "../features/chat/useChat";

export function MessagesPage() {
  const { peer } = useParams();
  const { account, online, friends } = useChatAccount();
  const inbox = useChatInbox();
  const selected = friends.find((friend) => friend.profile.id === peer)?.profile;
  const chats = inbox.data ?? friends.map(({ profile }) => ({ profile, lastMessage: null, unread: 0 }));
  return <div className="page chat-page">
    {!account ? <div className="chat-empty"><h1>{t("chat.title")}</h1><Link className="secondary-button" to="/friends">{t("nav.friends")}</Link></div> :
      <div className="chat-layout" data-selected={Boolean(peer)}>
        <ChatConversationList account={account} chats={chats} friends={friends} online={online} selected={selected?.id}
          failed={inbox.isError} onRetry={() => void inbox.refetch()} />
        {selected ? <ChatThread key={JSON.stringify([account.serverUrl, account.profileId, selected.id])} account={account} profile={selected} online={online} /> :
          <ChatUnselected friends={friends} online={online} missing={Boolean(peer)} />}
      </div>}
  </div>;
}
