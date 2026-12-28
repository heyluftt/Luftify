import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";
import { BANNER_SCENES } from "../../fx/banners/bannerScenes";

const LIGHT = new Set(["stars", "sparkle", "waves", "veil", "lights"]);

export function BannerEffect({ effect, tint = "" }: { effect: string; tint?: string }) {
  const scene = BANNER_SCENES[effect];
  if (!scene || !fxAvailable()) return null;
  return <FxCanvas className={effect === "rain" ? "banner-effect banner-effect-misted" : LIGHT.has(effect) ? "banner-effect banner-effect-light" : "banner-effect"} scene={scene} tint={tint} pointer maxScale={1.5} />;
}
