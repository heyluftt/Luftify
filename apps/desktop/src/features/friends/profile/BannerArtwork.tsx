import { BACKDROPS } from "../../fx/backdrops";
import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";

/** The painted scene of a preset background; its colours in profile-banners.css show until it is ready. */
export function BannerArtwork({ banner, still, tint }: { banner: string; still: boolean; tint: string }) {
  const scene = BACKDROPS[banner];
  if (!scene || !fxAvailable()) return null;
  return <FxCanvas className="profile-banner-artwork" scene={scene} pointer still={still} tint={tint} fps={30} maxScale={1.25} />;
}
