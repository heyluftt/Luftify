import type { ReactNode } from "react";
import { ListPlus, Play } from "lucide-react";
import { AlbumArt } from "../../components/AlbumArt";
import { HeroImage } from "../../components/entity/HeroImage";
import { FitTitle } from "../../components/ui/FitTitle";
import { t } from "../../i18n";
import { useCoverTint } from "../theme/useCoverTint";
import { useRoomSelectionIntent } from "../listen-together/roomSelectionIntent";
import { entitySubtitle, searchKindLabel } from "./searchEntityKind";
import { hitName, type SearchHit } from "./searchRanking";
import { SearchTopArtist } from "./SearchTopArtist";

interface SearchTopResultProps {
  hit: SearchHit;
  onOpen: (hit: SearchHit) => void;
  onPlay: (hit: SearchHit) => void;
}

export function SearchTopResult({ hit, onOpen, onPlay }: SearchTopResultProps) {
  const roomIntent = useRoomSelectionIntent();
  if (hit.kind === "artists") return <SearchTopArtist artist={hit.entry} onOpen={() => onOpen(hit)} />;

  const name = hitName(hit);
  const track = hit.kind === "tracks";
  const queues = track && roomIntent === "queue";
  const playLabel = track && roomIntent !== "none"
    ? t(queues ? "listen.selection.addName" : "listen.selection.nowName", { name })
    : t("search.play", { name });
  const owner = track ? hit.track.creators.map((creator) => creator.name).join(", ") : entitySubtitle(hit.entry, hit.kind);
  const kind = searchKindLabel(hit.kind);
  const offline = track && roomIntent === "offline";

  return (
    <SearchTopCard
      name={name}
      detail={owner && owner !== kind ? `${kind} · ${owner}` : kind}
      image={track ? hit.track.coverUri : hit.entry.coverUri}
      openLabel={track ? playLabel : t("search.open", { name })}
      playLabel={playLabel}
      disabled={offline}
      queues={queues}
      onOpen={() => onOpen(hit)}
      onPlay={() => onPlay(hit)}
    />
  );
}

interface SearchTopCardProps {
  name: string;
  detail: ReactNode;
  image: string | undefined;
  /** fills the card */
  picture?: { image: string; portrait: boolean; onError: () => void } | undefined;
  hideCover?: boolean;
  openLabel: string;
  playLabel: string;
  disabled?: boolean;
  queues?: boolean;
  onOpen: () => void;
  onPlay?: (() => void) | undefined;
  children?: ReactNode;
}

export function SearchTopCard({ name, detail, image, picture, hideCover = false, openLabel, playLabel, disabled = false, queues = false, onOpen, onPlay, children }: SearchTopCardProps) {
  const tint = useCoverTint(image);
  const back = ["search-top-back", picture && "has-image", picture?.portrait && "is-portrait"].filter(Boolean).join(" ");
  return (
    <section className="search-result-section" aria-label={t("search.topResult")}>
      <div className={children ? "search-top-card has-songs" : "search-top-card"} style={tint}>
        <div className={back} aria-hidden="true">
          {picture && <HeroImage key={picture.image} image={picture.image} onError={picture.onError} />}
        </div>
        <button type="button" className="search-top-open" disabled={disabled} aria-label={openLabel} onClick={onOpen} />
        <div className="search-top-main">
          {!hideCover && <AlbumArt title={name} image={image} size="large" priority />}
          <div className="search-top-copy">
            <FitTitle as="strong" name={name} longFrom={18} />
            <p>{detail}</p>
            {onPlay && (
              <button type="button" className="primary-button hero-play" disabled={disabled} aria-label={playLabel} onClick={onPlay}>
                {queues ? <ListPlus size={18} aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" />}
                {t(queues ? "listen.room.add" : "home.play")}
              </button>
            )}
          </div>
        </div>
        {children && <div className="search-top-songs">{children}</div>}
      </div>
    </section>
  );
}
