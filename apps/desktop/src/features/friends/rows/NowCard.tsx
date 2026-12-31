import { ListPlus, Play } from "lucide-react";
import { AlbumArt } from "../../../components/AlbumArt";
import { SoftCover } from "../../../components/SoftCover";
import { t } from "../../../i18n";
import { desktopApi } from "../../../services/desktopApi";
import type { SharedTrack } from "../../listen-together/listenTogetherTypes";
import { playbackCommands } from "../../playback/playbackCommands";
import type { FriendEntry, FriendsControls } from "../friendsTypes";
import { ListenAlongButton } from "../listen-along/ListenAlongButton";
import { playedAgo } from "../profile/friendsTime";
import { LiveProgress } from "./LiveProgress";

export const trackTitle = (track: SharedTrack) => track.title || t("listen.untitledTrack");
export const trackArtists = (track: SharedTrack) => track.artists?.join(", ") || t("listen.unknownArtist");
export const playable = (track: SharedTrack) => track.uri.startsWith("spotify:track:");

export function NowCard({ friend, controls, offline, own = false }: { friend: FriendEntry; controls: FriendsControls; offline: boolean; own?: boolean }) {
  const { presence } = friend;
  const track = offline ? null : presence.track;
  const last = offline ? undefined : friend.recent?.[0];
  const shown = track ?? last?.track;
  if (!shown) return <p className="now-card-empty">{t("friendsPage.nothingShared")}</p>;
  const title = trackTitle(shown);
  return <section className="now-card" data-live={(track && presence.isPlaying) || undefined} data-idle={!track || undefined} aria-label={title}>
    {shown.coverUri && <SoftCover key={shown.coverUri} image={shown.coverUri} className="now-card-glow" />}
    <span className="now-card-art" key={shown.uri} data-enter="" onAnimationEnd={(event) => event.currentTarget.removeAttribute("data-enter")}><AlbumArt title={title} image={shown.coverUri} size="large" priority /></span>
    <div className="now-card-copy">
      <span className="now-card-label"><i aria-hidden="true" />
        {track ? t(presence.isPlaying ? "friends.listening" : "friendsPage.paused") : t("friendsPage.lastPlayedAgo", { ago: playedAgo(last!.playedAtMs) })}
      </span>
      <strong title={title}>{title}</strong>
      <small>{trackArtists(shown)}</small>
      {track && <LiveProgress presence={presence} times />}
      {!(own && track) && <div className="now-card-actions">
        {!own && <ListenAlongButton friend={friend} controls={controls} disabled={offline} />}
        {playable(shown) && <button type="button" className="secondary-button" onClick={() => playbackCommands.playUri(shown.uri)}>
          <Play size={15} aria-hidden="true" fill="currentColor" />{t("friendsPage.play")}
        </button>}
        {playable(shown) && <button type="button" className="icon-button" title={t("friendsPage.queue")} aria-label={t("friendsPage.queue")}
          onClick={() => void desktopApi.addToQueue(shown.uri).catch(() => undefined)}><ListPlus size={17} aria-hidden="true" /></button>}
      </div>}
    </div>
  </section>;
}
