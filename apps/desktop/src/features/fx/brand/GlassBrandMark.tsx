import { useMemo } from "react";
import { createMusicLevels, useMusicLevels } from "../../theme/useMusicLevels";
import { readColor } from "../engine";
import { FxCanvas } from "../FxCanvas";
import { GLASS_BALL } from "./brandScene";

export function GlassBrandMark() {
  const levels = useMemo(createMusicLevels, []);
  useMusicLevels(levels, true, true);
  const params = useMemo(() => {
    let second: [number, number, number] = [1, 1, 1];
    let readAt = -1e9;
    return () => {
      const now = performance.now();
      if (now - readAt > 900) {
        readAt = now;
        const css = getComputedStyle(document.documentElement);
        second = readColor(css.getPropertyValue("--prisma-pigment-2").trim() || css.getPropertyValue("--accent").trim());
      }
      return [...second, Math.min(1, levels.beat * .7 + levels.energy * .5)] as const;
    };
  }, [levels]);
  return <span className="sidebar-brand-ball"><FxCanvas scene={GLASS_BALL} fps={30} pointer params={params} /></span>;
}
