import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";
import { BANNER_SCENES } from "../../fx/banners/bannerScenes";

export function BannerEffect({ effect }: { effect: string }) {
  const scene = BANNER_SCENES[effect];
  if (!scene || !fxAvailable()) return null;
  return <FxCanvas className="banner-effect" scene={scene} pointer maxScale={1.5} />;
}
