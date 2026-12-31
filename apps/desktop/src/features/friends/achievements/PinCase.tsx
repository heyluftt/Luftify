import type { CSSProperties, KeyboardEvent } from "react";
import { t } from "../../../i18n";
import { warmHero } from "../../fx/pins/pinArt";
import { achievementName } from "./achievements";
import { familyName, type FamilyKey } from "./families";
import type { FamilyState } from "./familyState";
import { Pin } from "./Pin";

const columnsOf = (cells: HTMLElement[]) => cells.filter((cell) => cell.offsetTop === cells[0]!.offsetTop).length;

export function PinCase({ families, selected, onSelect }: { families: readonly FamilyState[]; selected: FamilyKey; onSelect: (key: FamilyKey) => void }) {
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const cells = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
    const at = cells.indexOf(event.target as HTMLElement);
    const moves: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + columnsOf(cells), ArrowUp: at - columnsOf(cells), Home: 0, End: cells.length - 1 };
    const to = moves[event.key];
    if (at < 0 || to === undefined) return;
    event.preventDefault();
    const next = families[to];
    if (!next) return;
    onSelect(next.key);
    cells[to]!.focus();
  };

  return <div className="pin-case" role="tablist" aria-label={t("achievements.title")} onKeyDown={onKeyDown}>
    {families.map(({ key, best, next }, index) => {
      const on = key === selected;
      const name = t(best ? achievementName(best.id) : familyName(key));
      return <button key={key} type="button" role="tab" className="pin-cell" id={`pin-${key}`} aria-selected={on} aria-controls="pin-detail" tabIndex={on ? 0 : -1}
        data-locked={best ? undefined : ""} title={t(familyName(key))} aria-label={best ? `${t(familyName(key))}: ${name}` : name} style={{ "--n": index, "--share": next?.share ?? 1 } as CSSProperties} onPointerEnter={() => { if (best) warmHero(best.id); }} onClick={() => onSelect(key)}>
        <Pin id={(best ?? next)!.id} size="lg" locked={!best} />
        <span className="pin-cell-name">{name}</span>
        <i className="pin-line" data-full={next ? undefined : ""} />
      </button>;
    })}
  </div>;
}
