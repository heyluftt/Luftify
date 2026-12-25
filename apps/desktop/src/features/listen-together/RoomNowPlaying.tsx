import { Music2 } from "lucide-react";
import { t } from "../../i18n";
import type { ListenTogetherStatus } from "./listenTogetherTypes";
import { AddedBy, SharedTrackCover, trackDuration } from "./SharedTrackDisplay";

export function RoomNowPlaying({ status }: { status: ListenTogetherStatus }) {
  const current = status.queue?.current;
  if (!current) {
    return <section className="room-now" data-empty="true" aria-label={t("listen.queuePlaying")}>
      <span className="room-now-idle" aria-hidden="true"><Music2 size={26} /></span>
      <div className="room-now-copy"><strong>{t("listen.now.empty")}</strong><p>{t("listen.now.emptyHint")}</p></div>
    </section>;
  }
  const { track } = current;
  const person = status.participants.find((entry) => entry.id === current.addedById);
  const duration = trackDuration(track.durationMs);
  return <section className="room-now" aria-label={t("listen.queuePlaying")}>
    <SharedTrackCover track={track} featured />
    <div className="room-now-copy">
      <span className="room-now-label"><i aria-hidden="true" />{t("listen.queuePlaying")}</span>
      <strong title={track.title}>{track.title || t("listen.untitledTrack")}</strong>
      <span className="shared-track-artists">{track.artists?.length ? track.artists.join(", ") : t("listen.unknownArtist")}</span>
      <span className="room-now-meta">
        <AddedBy name={person?.displayName || current.addedByName} avatar={person?.avatarUri} named />
        {current.group && <span>{current.group.name}</span>}
        {duration && <span className="shared-track-duration">{duration}</span>}
      </span>
    </div>
  </section>;
}
