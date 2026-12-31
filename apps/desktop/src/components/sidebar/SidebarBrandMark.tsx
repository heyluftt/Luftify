import { useEffect, useId, useState, type ComponentType } from "react";
import { AerisBrandMark } from "../../features/theme/aeris/AerisBrandMark";
import { GlassBrandMark } from "../../features/theme/glass/GlassBrandMark";
import { PixelpopBrandMark } from "../../features/theme/pixelpop/PixelpopBrandMark";
import { ModularBrandMark } from "../../features/theme/modular/ModularBrandMark";
import { useActiveTheme } from "../../features/theme/useActiveTheme";
import { BrandLayer, type BrandPaint } from "./brand/BrandLayer";
import { AtelierMark, DarkMark, LightMark } from "./brand/ClassicMarks";
import { PolarisMark, VioletMark } from "./brand/CelestialMarks";
import { CalamusMark, PrismaMark } from "./brand/MaterialMarks";
import { RedlineMark, RoseMark } from "./brand/OrganicMarks";

const MARKS: Record<string, ComponentType<{ paint: BrandPaint }>> = {
  "luft.light": LightMark,
  "luft.atelier": AtelierMark,
  "luft.violet": VioletMark,
  "luft.redline": RedlineMark,
  "luft.glass": GlassBrandMark,
  "luft.rose": RoseMark,
  "luft.polaris": PolarisMark,
  "luft.prisma": PrismaMark,
  "luft.calamus": CalamusMark,
  "luft.aeris": AerisBrandMark,
  "luft.pixelpop": PixelpopBrandMark,
  "luft.modular": ModularBrandMark,
};

export function SidebarBrandMark() {
  const id = `brand-${useId().replaceAll(":", "")}`;
  const paint = (name: string) => `url(#${id}-${name})`;
  const Mark = MARKS[useActiveTheme() ?? ""] ?? DarkMark;
  const [hidden, setHidden] = useState(() => document.hidden);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return (
    <span className="sidebar-brand-orbit" data-paused={hidden || undefined} aria-hidden="true">
      <BrandLayer>
        <defs>
          <radialGradient id={`${id}-orb`} cx=".3" cy=".24" r=".82">
            <stop stopColor="var(--brand-light)" />
            <stop offset=".38" stopColor="var(--accent)" />
            <stop offset="1" stopColor="var(--brand-depth)" />
          </radialGradient>
          <linearGradient id={`${id}-glass`} x1="12" y1="10" x2="48" y2="54" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--brand-light)" stopOpacity=".9" />
            <stop offset=".48" stopColor="var(--accent)" stopOpacity=".62" />
            <stop offset="1" stopColor="var(--brand-depth)" stopOpacity=".9" />
          </linearGradient>
          <linearGradient id={`${id}-rim`} x1="10" y1="6" x2="53" y2="58" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--brand-light)" stopOpacity=".85" />
            <stop offset=".5" stopColor="var(--accent)" stopOpacity=".22" />
            <stop offset="1" stopColor="var(--brand-secondary)" stopOpacity=".72" />
          </linearGradient>
          <radialGradient id={`${id}-aura`}>
            <stop stopColor="var(--accent)" stopOpacity=".2" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle className="brand-orbit-aura" cx="32" cy="32" r="31" fill={paint("aura")} />
      </BrandLayer>
      <Mark paint={paint} />
    </span>
  );
}
