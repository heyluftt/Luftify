import { useMemo, type CSSProperties } from "react";
import type { CoverPalette } from "../coverPalette";
import { prismaPigments } from "../prismaMaterial";
import { GlassLens } from "./GlassLens";

type LightStyle = CSSProperties & Record<`--glass-c${number}`, string>;

function lightStyle(palette: CoverPalette): LightStyle {
  const [first, second, third, fourth] = prismaPigments(palette);
  return { "--glass-c1": first, "--glass-c2": second, "--glass-c3": third, "--glass-c4": fourth };
}

function GlassLight({ phase, palette }: { phase: "entering" | "leaving"; palette: CoverPalette }) {
  const style = useMemo(() => lightStyle(palette), [palette]);
  return <div className={`glass-light is-${phase}`} style={style}>
    <i className="glass-pool glass-pool-a" />
    <i className="glass-pool glass-pool-b" />
    <i className="glass-pool glass-pool-c" />
    <i className="glass-spectrum" />
    <i className="glass-ray" />
  </div>;
}

export function GlassScene({ current, previous, revision }: {
  current: CoverPalette;
  previous: CoverPalette | undefined;
  revision: number;
}) {
  return <div className="glass-scene" aria-hidden="true">
    <i className="glass-floor" />
    {previous && <GlassLight key={`previous-${revision}`} phase="leaving" palette={previous} />}
    <GlassLight key={`current-${revision}`} phase="entering" palette={current} />
    <i className="glass-glint" />
    <GlassLens />
  </div>;
}
