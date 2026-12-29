import type { ArtistOverview } from "@luft/protocol-types";
import { useLayoutEffect, useRef, useState } from "react";
import { AlbumArt } from "../../../components/AlbumArt";
import { t } from "../../../i18n";
import { compactNumber } from "../../compactNumber";

export function ArtistAbout({ name, image, overview }: { name: string; image: string | undefined; overview: ArtistOverview }) {
  const text = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const { biography, monthlyListeners, followers, worldRank } = overview;

  useLayoutEffect(() => {
    const element = text.current;
    if (element && !open) setCut(element.scrollHeight > element.clientHeight + 2);
  }, [biography, open]);

  if (!biography) return null;
  const facts = [
    [monthlyListeners && compactNumber(monthlyListeners), t("artist.listenersMonth")],
    [followers && compactNumber(followers), t("artist.followers")],
    [worldRank && `#${worldRank}`, t("artist.worldRank")],
  ].filter(([value]) => value);

  return (
    <section className="section-block artist-about">
      <AlbumArt title={name} size="feature" image={image} />
      <div>
        <h2>{t("artist.about", { name })}</h2>
        {facts.length > 0 && (
          <dl>
            {facts.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        )}
        <p ref={text} className={open ? undefined : "is-cut"}>{biography}</p>
        {(cut || open) && (
          <button type="button" className="section-more" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? t("artist.showLess") : t("artist.readMore")}
          </button>
        )}
      </div>
    </section>
  );
}
