import { ArrowRight, Play } from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import { t } from "../../../i18n";
import { BigTime } from "./BigTime";
import type { InsightRow } from "./insightRows";

const SHORT = 5;
const LONG = 10;

/** One column: number one as a picture, the places after it below. */
export function InsightsRanking({ kind, title, empty, rows }: {
  kind: "artists" | "songs";
  title: string;
  empty: string;
  rows: InsightRow[];
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [first, ...rest] = rows.slice(0, open ? LONG : SHORT);
  const Icon = kind === "songs" ? Play : ArrowRight;
  return (
    <section className="insights-column" data-kind={kind} aria-labelledby={id}>
      <header className="insights-column-head">
        <h2 id={id}>{title}</h2>
        {rows.length > SHORT && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? "analytics.less" : "analytics.topTen")}</button>}
      </header>
      {!first ? <p className="insights-empty">{empty}</p> : <>
        <button key={first.key} type="button" className="insights-first" onClick={first.onSelect} disabled={!first.onSelect} aria-label={first.action}>
          {first.art("large")}
          {first.onSelect && <span className="insights-first-action" aria-hidden="true"><Icon size={18} {...(kind === "songs" ? { fill: "currentColor" } : {})} /></span>}
          <span className="insights-first-copy">
            <strong>{first.title}</strong>
            {first.subtitle && <small>{first.subtitle}</small>}
            <BigTime ms={first.listeningMs} />
          </span>
        </button>
        <ol className="insights-places" start={2}>
          {rest.map((row, index) => <li key={row.key} style={{ "--i": index % (SHORT - 1) } as CSSProperties}>
            <button type="button" onClick={row.onSelect} disabled={!row.onSelect} aria-label={row.action}>
              <span className="insights-place">{index + 2}</span>
              <span className="insights-place-art">{row.art("small")}</span>
              <span className="insights-place-copy">
                <strong>{row.title}</strong>
                {row.subtitle ? <small>{row.subtitle}</small> : <i style={{ "--share": row.listeningMs / Math.max(1, first.listeningMs) } as CSSProperties} aria-hidden="true" />}
              </span>
              <BigTime ms={row.listeningMs} />
            </button>
          </li>)}
        </ol>
      </>}
    </section>
  );
}
