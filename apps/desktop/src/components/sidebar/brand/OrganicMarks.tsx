import { BrandLayer, type BrandPaint } from "./BrandLayer";
import { OrbitTrack, ROUND_TRACK } from "./OrbitTrack";

export function RedlineMark({ paint }: { paint: BrandPaint }) {
  return <>
    <OrbitTrack d="M19 9H45L58 32 45 55H19L6 32Z" paint={paint} phase={.2} small />
    <BrandLayer><path d="M21 14h10m12 36H33M11 30l4-7M53 34l-4 7" className="brand-orbit-engraving" /></BrandLayer>
    <span className="brand-layer brand-redline-flame"><BrandLayer>
      <path d="M34 16c1 9 12 13 10 23-1 7-7 11-13 10-8-1-13-7-11-14 1-4 4-7 8-12-1 6 0 9 3 10 4-4 4-9 3-17Z" fill={paint("orb")} />
      <path d="M32 31c-2 6-7 8-5 12 2 4 9 4 11-1 1-3-2-7-6-11Z" fill="var(--brand-secondary)" />
      <path d="M29 42c0-3 2-4 3-7 3 3 5 8 0 10" fill="var(--brand-light)" fillOpacity=".65" />
    </BrandLayer></span>
    <span className="brand-layer brand-redline-ember"><BrandLayer><circle cx="39" cy="19" r="1" fill="var(--brand-secondary)" /></BrandLayer></span>
  </>;
}

export function RoseMark({ paint }: { paint: BrandPaint }) {
  return <>
    <OrbitTrack d={ROUND_TRACK} paint={paint} small phase={.35} />
    <span className="brand-layer brand-rose-bloom"><BrandLayer>
      {[0, 60, 120, 180, 240, 300].map(angle => <g key={angle} transform={`rotate(${angle} 32 32)`}>
        <path d="M32 32C18 27 21 12 32 13c9 1 11 12 0 19Z" fill={paint("glass")} fillOpacity=".65" stroke={paint("rim")} strokeWidth=".65" />
        <path d="M32 16c-3 4-3 10 0 16" stroke="var(--brand-light)" strokeWidth=".55" opacity=".6" />
      </g>)}
      <circle cx="32" cy="32" r="6" fill={paint("orb")} stroke={paint("rim")} strokeWidth=".7" />
      <path d="M29 29a4 4 0 0 1 4-1" className="brand-orbit-glint" />
    </BrandLayer></span>
  </>;
}
