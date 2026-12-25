import { Music2, Play } from "lucide-react";
import { AlbumArt } from "../../../components/AlbumArt";
import { t } from "../../../i18n";
import { playbackCommands } from "../../playback/playbackCommands";
import type { RecentTrack } from "../friendsTypes";
import { playedAgo } from "../profile/friendsTime";
import { playable, trackArtists, trackTitle } from "./NowCard";

export function RecentTracks({ title, entries }: { title: string; entries: RecentTrack[] }) {
  if (!entries.length) return null;
  return <section className="recent-tracks" aria-label={title}>
    <h3>{title}</h3>
    <ol>{entries.map(({ track, playedAtMs }) => <li key={`${track.uri}-${playedAtMs}`}>
      <button type="button" disabled={!playable(track)} onClick={() => playbackCommands.playUri(track.uri)}
        aria-label={t("friendProfile.playTrack", { title: trackTitle(track) })}>
        <span className="recent-tracks-art">
          {track.coverUri ? <AlbumArt title="" image={track.coverUri} size="tiny" /> : <Music2 size={15} aria-hidden="true" />}
          <Play size={13} aria-hidden="true" fill="currentColor" />
        </span>
        <span className="recent-tracks-copy"><strong>{trackTitle(track)}</strong><small>{trackArtists(track)}</small></span>
        <time dateTime={new Date(playedAtMs).toISOString()}>{playedAgo(playedAtMs)}</time>
      </button>
    </li>)}</ol>
  </section>;
}

/** Only the covers, for the row. */
export function RecentStrip({ title, entries }: { title: string; entries: RecentTrack[] }) {
  if (!entries.length) return null;
  return <section className="recent-strip" aria-label={title}>
    <h3>{title}</h3>
    <ol>{entries.map(({ track, playedAtMs }) => {
      const label = `${trackTitle(track)} · ${trackArtists(track)}`;
      return <li key={`${track.uri}-${playedAtMs}`}>
        <button type="button" className="recent-tracks-art" disabled={!playable(track)} title={label}
          aria-label={t("friendProfile.playTrack", { title: label })} onClick={() => playbackCommands.playUri(track.uri)}>
          {track.coverUri ? <AlbumArt title="" image={track.coverUri} size="tiny" /> : <Music2 size={15} aria-hidden="true" />}
          <Play size={14} aria-hidden="true" fill="currentColor" />
        </button>
      </li>;
    })}</ol>
  </section>;
}
