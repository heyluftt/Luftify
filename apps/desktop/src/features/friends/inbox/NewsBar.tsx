import { ChevronDown } from "lucide-react";
import { t } from "../../../i18n";
import { ProfileAvatar } from "../../listen-together/ProfileAvatar";
import { Fold } from "../Fold";
import type { FriendsControls, SocialSnapshot } from "../friendsTypes";
import { InvitationItem, RequestItem, ShareItems } from "./NewsItems";

export function NewsBar({ snapshot, controls, disabled, open, onToggle }: {
  snapshot: SocialSnapshot;
  controls: FriendsControls;
  disabled: boolean;
  // null = not decided yet
  open: boolean | null;
  onToggle: (open: boolean) => void;
}) {
  const invitations = snapshot.invitations.filter((invitation) => invitation.expiresAtMs > Date.now());
  const requests = snapshot.incomingRequests;
  const shares = snapshot.playlistShares ?? [];
  const count = invitations.length + requests.length + shares.length;
  if (!count) return null;
  const busy = disabled || controls.pending;
  const shown = open ?? invitations.length > 0;
  const faces = [...invitations.map((entry) => entry.from), ...requests.map((entry) => entry.profile), ...shares.map((entry) => entry.from)]
    .filter((profile, index, all) => all.findIndex((other) => other.id === profile.id) === index).slice(0, 3);
  const lines = [
    ...invitations.map((entry) => t("friendsPage.newsInvite", { name: entry.from.displayName })),
    ...requests.map((entry) => t("friendsPage.newsRequest", { name: entry.profile.displayName })),
    ...shares.map((entry) => t("friendsPage.newsPlaylist", { name: entry.from.displayName })),
  ];
  return <section className="news-bar" data-open={shown || undefined}>
    <button type="button" className="news-head" aria-expanded={shown} aria-controls="news-items" onClick={() => onToggle(!shown)}>
      <span className="news-faces" aria-hidden="true">{faces.map((profile) => <ProfileAvatar key={profile.id} name={profile.displayName} uri={profile.avatarUri} />)}</span>
      <span className="news-line"><b>{t("friendsPage.newCount", { n: count })}</b>{lines.join(" · ")}</span>
      <ChevronDown className="news-chevron" size={18} aria-hidden="true" />
    </button>
    <Fold open={shown} id="news-items">
      <ul className="news-items">
        {invitations.map((invitation) => <InvitationItem key={invitation.id} invitation={invitation} snapshot={snapshot} controls={controls} disabled={busy} />)}
        {requests.map((request) => <RequestItem key={request.id} request={request} controls={controls} disabled={busy} />)}
        <ShareItems shares={shares} controls={controls} disabled={busy} />
      </ul>
    </Fold>
  </section>;
}
