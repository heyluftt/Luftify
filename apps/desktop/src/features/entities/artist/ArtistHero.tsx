import type { ArtistRelease } from "@luft/protocol-types";
import { Play } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { AlbumArt } from "../../../components/AlbumArt";
import { FitTitle } from "../../../components/ui/FitTitle";
import { t } from "../../../i18n";
import { compactNumber } from "../../compactNumber";
import { useCoverTint } from "../../theme/useCoverTint";
import { releaseDateText, releaseTypeLabel } from "../releaseText";
import { ArtistBackdrop } from "./ArtistBackdrop";
import { ArtistBar } from "./ArtistBar";

interface ArtistHeroProps {
  name: string;
  image: string | undefined;
  header: string | undefined;
  /** Still unknown whether there is a wide picture. */
  pending: boolean;
  listeners: number | undefined;
  latest: ArtistRelease | undefined;
  onPlay: (() => void) | undefined;
  actions?: ReactNode;
}

export function ArtistHero({ name, image, header, pending, listeners, latest, onPlay, actions }: ArtistHeroProps) {
  const navigate = useNavigate();
  const tint = useCoverTint(image);
  const [broken, setBroken] = useState(false);
  const wide = broken ? undefined : header;
  const picture = wide ?? (pending ? undefined : image);

  return (
    <section className="artist-hero">
      <ArtistBackdrop image={picture} portrait={!wide} tint={tint} onError={() => setBroken(true)} />
      <div className="entity-hero-copy artist-hero-copy">
        <FitTitle name={name} longFrom={16} />
        <p className="artist-hero-meta">
          {listeners !== undefined
            ? <><strong>{compactNumber(listeners)}</strong> {t("artist.listeners")}</>
            : t("entity.artist")}
        </p>
        <div className="hero-actions">
          {onPlay && (
            <button type="button" className="primary-button hero-play" aria-label={t("entity.playName", { name })} onClick={onPlay}>
              <Play fill="currentColor" size={18} aria-hidden="true" />{t("home.play")}
            </button>
          )}
          {actions}
        </div>
      </div>
      {latest && (
        <button type="button" className="artist-latest" aria-label={t("artist.open", { name: latest.name })}
          onClick={() => navigate(`/album/${encodeURIComponent(latest.uri)}`, { state: latest })}>
          <AlbumArt title={latest.name} size="medium" image={latest.coverUri} />
          <span>
            <small>{t("artist.latest")}</small>
            <strong title={latest.name}>{latest.name}</strong>
            <small>{[releaseTypeLabel(latest.releaseType), releaseDateText(latest)].filter(Boolean).join(" · ")}</small>
          </span>
        </button>
      )}
      <ArtistBar name={name} image={image} onPlay={onPlay} />
    </section>
  );
}
