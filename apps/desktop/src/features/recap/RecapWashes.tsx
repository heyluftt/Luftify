import type { RecapLook } from "./recapLook";

export function RecapWashes({ looks, active }: { looks: Map<string, RecapLook>; active: string | undefined }) {
  const shown = active && looks.has(active) ? active : looks.keys().next().value;
  return <div className="recap-washes" aria-hidden="true">
    {[...looks].map(([cover, { wash }]) => wash && <img key={cover} src={wash} alt="" data-active={cover === shown || undefined} />)}
  </div>;
}
