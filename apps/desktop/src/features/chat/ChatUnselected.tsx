import { MessagesSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { t } from "../../i18n";
import type { FriendEntry } from "../friends/friendsTypes";
import { activityOf } from "../friends/profile/friendStatus";
import { ChatAvatar } from "./ChatAvatar";

export function ChatUnselected({ friends, online, missing }: { friends: FriendEntry[]; online: boolean; missing: boolean }) {
  const around = friends.filter((friend) => activityOf(friend, !online) !== "offline").slice(0, 6);
  return <section className="chat-unselected">
    <span className="chat-unselected-mark" aria-hidden="true"><MessagesSquare size={30} /></span>
    <strong>{t(missing ? "chat.unavailable" : "chat.select")}</strong>
    {missing && <Link className="secondary-button" to="/messages">{t("chat.back")}</Link>}
    {!missing && around.length > 0 && <div className="chat-around">
      <small>{t("chat.aroundNow")}</small>
      <div>{around.map(({ profile }) => <Link key={profile.id} to={`/messages/${profile.id}`} className="chat-around-friend">
        <ChatAvatar profile={profile} size="sm" /><span>{profile.displayName}</span>
      </Link>)}</div>
    </div>}
  </section>;
}
