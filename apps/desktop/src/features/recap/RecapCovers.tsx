import { AlbumArt } from "../../components/AlbumArt";

export function RecapCoverStack({ covers, title }: { covers: string[]; title: string }) {
  const shown = covers.slice(0, 3);
  return (
    <div className="recap-cover-stack" data-count={shown.length} aria-hidden="true">
      {shown.length === 0 && <span className="recap-cover-slot is-placeholder"><AlbumArt title={title} size="large" /></span>}
      {shown.map((cover, index) => (
        <span key={cover} className="recap-cover-slot" data-position={index}>
          <AlbumArt title={title} image={cover} size="large" priority />
        </span>
      ))}
    </div>
  );
}
