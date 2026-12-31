import { useEffect, useRef } from "react";
import { t } from "../../../i18n";
import type { FriendEntry, SocialSnapshot } from "../friendsTypes";
import { friendsErrorText, useFriendsControls } from "../useFriends";
import { ProfileView } from "./ProfileView";
import { useViewedProfile, viewProfile } from "./viewedProfile";

const close = () => viewProfile(null);

/** Apart from the page, so opening a profile does not render every row again. */
export function ProfileViewHost({ snapshot, offline }: { snapshot: SocialSnapshot; offline: boolean }) {
  const { id, count } = useViewedProfile();
  const { controls, mutation } = useFriendsControls();
  const own = id === snapshot.me.id;
  const found: FriendEntry | null = !id ? null : own
    ? { profile: snapshot.me, presence: { online: !offline, track: null, isPlaying: false }, recent: snapshot.recent ?? [], stats: snapshot.stats ?? null }
    : snapshot.friends.find((friend) => friend.profile.id === id) ?? null;
  // no longer a friend: fade out with what was there
  const last = useRef<FriendEntry | null>(null);
  if (found) last.current = found;
  const entry = found ?? (last.current?.profile.id === id ? last.current : null);
  useEffect(() => { if (id && !entry) close(); }, [id, entry]);
  useEffect(() => close, []);
  useEffect(() => { if (id || !mutation.isPending) mutation.reset(); }, [id]);
  const error = mutation.isError ? friendsErrorText(mutation.error) : undefined;
  if (entry) return <ProfileView key={count} entry={entry} own={own} gone={!found} sharing={snapshot.options.shareListening && snapshot.options.presenceMode !== "invisible"}
    controls={controls} error={error} offline={offline} onClose={close} />;
  if (error) return <p className="friends-feedback" role="alert">{error}</p>;
  return mutation.isSuccess && mutation.variables.type === "invite" ? <p className="friends-feedback" data-success="true" role="status">{t("friends.inviteSent")}</p> : null;
}
