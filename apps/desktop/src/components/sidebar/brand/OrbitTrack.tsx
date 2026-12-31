import type { CSSProperties } from "react";
import { BrandLayer, type BrandPaint } from "./BrandLayer";
import { TRAIL_PIECES, trackMotion } from "./trackMotion";

export function OrbitTrack({ d, paint, period = 1, phase = 0, tilt = 0, small = false }: {
  d: string; paint: BrandPaint; period?: number; phase?: number; tilt?: number; small?: boolean;
}) {
  const motion = trackMotion(d);
  const lapped = (share: number) => ({ "--brand-phase": `calc(var(--brand-lap) * ${-share})` }) as CSSProperties;
  const style = {
    "--brand-lap": `calc(var(--brand-orbit-period) * ${period} * var(--loop-scale, 1))`,
    "--brand-ride": motion?.ride,
    "--brand-trail": motion?.trail,
    "--brand-rest": motion?.rest,
    rotate: tilt ? `${tilt}deg` : undefined,
  } as CSSProperties;
  return <span className="brand-layer brand-track" style={style}>
    <BrandLayer><path className="brand-track-line" d={d} stroke={paint("rim")} /></BrandLayer>
    {motion && <span className="brand-layer brand-track-trail">
      {TRAIL_PIECES.map((behind) => <span key={behind} className="brand-layer brand-track-piece" style={lapped(1 + phase - behind)}>
        <BrandLayer><path d={`M0 0H${motion.pieceLength.toFixed(2)}`} stroke="var(--brand-light)" /></BrandLayer>
      </span>)}
    </span>}
    <span className="brand-layer brand-track-satellite" style={lapped(phase)}>
      <BrandLayer>
        <circle r={small ? 3.5 : 5.5} fill={paint("aura")} />
        <circle r={small ? 1.7 : 3} fill={paint("orb")} stroke="var(--brand-light)" strokeWidth=".65" />
        <circle cx={small ? -.45 : -.7} cy={small ? -.45 : -.9} r={small ? .45 : .7} fill="var(--brand-light)" />
      </BrandLayer>
    </span>
  </span>;
}

export const ROUND_TRACK = "M32 7a25 25 0 1 1 0 50a25 25 0 1 1 0-50";
