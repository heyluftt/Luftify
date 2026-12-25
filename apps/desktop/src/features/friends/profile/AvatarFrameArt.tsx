import { useId, type ReactNode } from "react";
import { AurumFrame } from "./frames/AurumFrame";
import { donut } from "./frames/frameGeometry";
import { EmberFrame, VoltFrame } from "./frames/ElementFrames";
import { EqualizerFrame, RecordFrame, WaveFrame } from "./frames/MusicFrames";
import { RingFrame } from "./frames/RingFrames";
import { CometFrame, OrbitFrame } from "./frames/SkyFrames";

const ART: Record<string, (id: string) => ReactNode> = {
  accent: (id) => <RingFrame id={id} />,
  glow: () => null,
  ember: (id) => <EmberFrame id={id} />,
  volt: (id) => <VoltFrame id={id} />,
  record: (id) => <RecordFrame id={id} />,
  pulse: (id) => <EqualizerFrame id={id} />,
  wave: () => <WaveFrame />,
  orbit: (id) => <OrbitFrame id={id} layer="back" />,
  comet: (id) => <CometFrame id={id} />,
  aurum: (id) => <AurumFrame id={id} />,
};
export const MATERIAL_FRAMES = new Set(Object.keys(ART));

/**
 * The drawn frames (styles in profile-frame-art.css). Most sit behind the
 * picture; the orbit's near half also passes in front of it.
 */
export function AvatarFrameArt({ frame }: { frame: string }) {
  const id = useId().replace(/:/g, "");
  const art = ART[frame];
  if (!art) return null;
  return <>
    {frame === "glow" && <i className="avatar-frame-conic" aria-hidden="true" />}
    <svg className="avatar-frame-art" data-material={frame} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <FrameDefs id={id} />
      {art(id)}
    </svg>
    {frame === "orbit" && <svg className="avatar-frame-art" data-layer="front" data-material={frame} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <FrameDefs id={`${id}f`} />
      <OrbitFrame id={`${id}f`} layer="front" />
    </svg>}
  </>;
}

/** Gradients and soft lights the frames share; colours come from the profile (--frame…). */
function FrameDefs({ id }: { id: string }) {
  return <defs>
    <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop stopColor="var(--profile-gold-light)" /><stop offset=".25" stopColor="var(--profile-gold)" />
      <stop offset=".5" stopColor="var(--profile-gold-shadow)" /><stop offset=".68" stopColor="var(--profile-gold)" />
      <stop offset=".85" stopColor="var(--profile-gold-light)" /><stop offset="1" stopColor="var(--profile-gold)" />
    </linearGradient>
    <linearGradient id={`${id}-orbit`} x1="0" x2="1">
      <stop stopColor="var(--frame-facet)" /><stop offset=".5" stopColor="var(--frame-light)" /><stop offset="1" stopColor="var(--frame)" />
    </linearGradient>
    <linearGradient id={`${id}-bar`} x1="0" y1="1" x2="0" y2="0">
      <stop stopColor="var(--frame)" /><stop offset="1" stopColor="var(--frame-light)" />
    </linearGradient>
    <filter id={`${id}-soft`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.1" /></filter>
    <filter id={`${id}-soft-glow`} x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="1.6" result="blur" />
      <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
    <mask id={`${id}-disc`} maskUnits="userSpaceOnUse" x="-10" y="-10" width="140" height="140">
      <path d={donut(49, 64.6)} fillRule="evenodd" fill="white" />
    </mask>
    {/* The orbit's near and far halves, in the ring's own tilted coordinates. */}
    <mask id={`${id}-near`} maskUnits="userSpaceOnUse" x="-60" y="-60" width="240" height="240">
      <rect x="-60" y="60" width="240" height="120" fill="white" />
    </mask>
    <mask id={`${id}-far`} maskUnits="userSpaceOnUse" x="-60" y="-60" width="240" height="240">
      <rect x="-60" y="-60" width="240" height="120" fill="white" />
    </mask>
  </defs>;
}
