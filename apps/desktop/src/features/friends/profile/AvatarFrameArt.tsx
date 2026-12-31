import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";
import { FRAME_SCENES } from "../../fx/frames/frameScenes";

export function AvatarFrameArt({ frame, large, tint = "" }: { frame: string; large: boolean; tint?: string }) {
  const scene = FRAME_SCENES[frame];
  if (!scene) return null;
  if (!fxAvailable()) return <i className="avatar-frame-plain" aria-hidden="true" />;
  return <FxCanvas className="avatar-frame-art" scene={scene} fps={large ? 60 : 30} pointer={large} tint={tint} />;
}
