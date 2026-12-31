import { useId } from "react";
import { BrandLayer, type BrandPaint } from "../../../components/sidebar/brand/BrandLayer";
import { OrbitTrack, ROUND_TRACK } from "../../../components/sidebar/brand/OrbitTrack";

const COLORS = [1, 2, 3, 4].map((n) => `var(--glass-c${n}, var(--accent))`);
const PANE = { x: 22, y: 22.5, width: 27, height: 27, rx: 8 };

/** A pane of glass in front of a lit ball, which looks bigger through it. */
export function GlassBrandMark({ paint }: { paint: BrandPaint }) {
  const id = `glass-${useId().replaceAll(":", "")}`;
  const own = (name: string) => `url(#${id}-${name})`;
  return <>
    <OrbitTrack d={ROUND_TRACK} paint={paint} small phase={.1} />
    <BrandLayer>
      <defs>
        <linearGradient id={`${id}-seam`} x1="0" y1="0" x2="1" y2="1">
          {COLORS.map((color, i) => <stop key={color} offset={i / 3} stopColor={`color-mix(in srgb, ${color} 70%, var(--text))`} />)}
        </linearGradient>
        <linearGradient id={`${id}-sheen`} x1=".1" y1="0" x2=".8" y2="1">
          <stop stopColor="var(--text)" stopOpacity=".5" />
          <stop offset=".45" stopColor="var(--text)" stopOpacity=".14" />
          <stop offset="1" stopColor="var(--text)" stopOpacity=".22" />
        </linearGradient>
        <linearGradient id={`${id}-bent`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={COLORS[1]} />
          <stop offset="1" stopColor={COLORS[2]} />
        </linearGradient>
        <clipPath id={`${id}-pane`}><rect {...PANE} /></clipPath>
      </defs>
      <circle cx="25" cy="25" r="11.5" fill={paint("orb")} />
      <path d="M17.5 23a8 8 0 0 1 6-5.5" className="brand-orbit-glint" />
    </BrandLayer>
    <span className="brand-layer brand-glass-pane"><BrandLayer>
      <rect {...PANE} fill="var(--canvas)" fillOpacity=".5" />
      <g clipPath={own("pane")}>
        <circle cx="23" cy="22" r="17.5" fill={own("bent")} opacity=".8" />
        <path d="M20 52 52 20v10L30 52Z" fill="var(--text)" opacity=".1" />
      </g>
      <rect {...PANE} fill={own("sheen")} stroke={own("seam")} strokeWidth="1.2" />
      <path d="M25.5 31a5.5 5.5 0 0 1 5.5-5h8" className="brand-orbit-glint" />
    </BrandLayer></span>
  </>;
}
