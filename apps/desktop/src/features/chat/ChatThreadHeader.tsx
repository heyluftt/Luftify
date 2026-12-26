import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { t } from "../../i18n";
import { profileLook } from "../friends/appearance";
import { ProfileName } from "../friends/profile/ProfileName";
import type { SocialProfile } from "../friends/friendsTypes";
import { ChatAvatar } from "./ChatAvatar";
import { ChatListening } from "./ChatListening";

export function ChatThreadHeader({ profile, online, typing }: { profile: SocialProfile; online: boolean; typing: boolean }) {
  const look = profileLook(profile);
  return <header className="chat-thread-heading">
    <Link className="icon-button chat-back" to="/messages" aria-label={t("chat.back")} title={t("chat.back")}><ArrowLeft size={18} /></Link>
    <ChatAvatar profile={profile} size="md" />
    <span className="chat-thread-who">
      <ProfileName as="strong" look={look} name={profile.displayName} />
      {!online ? <small>{t("chat.offline")}</small>
        : typing ? <small className="chat-writes">{t("chat.typing")}</small>
          : <ChatListening peer={profile.id} />}
    </span>
  </header>;
}
