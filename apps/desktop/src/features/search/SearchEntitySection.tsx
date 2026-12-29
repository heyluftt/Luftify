import type { EntitySummary } from "@luft/protocol-types";
import { useFittedRows } from "../../components/ui/fittedRows";
import { MediaTile } from "../../components/ui/MediaTile";
import { t } from "../../i18n";
import { entitySubtitle, type SearchEntityCategory } from "./searchEntityKind";
import { SearchSectionHeading } from "./SearchSectionHeading";

type SearchEntitySectionProps = {
  title: string;
  entries: EntitySummary[];
  category: SearchEntityCategory;
  onOpen: (entry: EntitySummary, category: SearchEntityCategory) => void;
  preview?: boolean;
  onShowAll?: (() => void) | undefined;
};

export function SearchEntitySection({
  title,
  entries,
  category,
  onOpen,
  preview = false,
  onShowAll,
}: SearchEntitySectionProps) {
  const fitted = useFittedRows(entries, 1);
  if (entries.length === 0) {
    return null;
  }

  const shown = preview ? fitted.shown : entries;

  return (
    <section
      className={`search-result-section search-entity-section search-entity-section-${category}`}
      aria-labelledby={`search-${category}-heading`}
    >
      <SearchSectionHeading
        id={`search-${category}-heading`}
        title={title}
        count={entries.length}
        onShowAll={!preview || fitted.more ? onShowAll : undefined}
      />

      <div ref={fitted.ref} className={category === "artists" ? "ds-grid is-round" : "ds-grid"}>
        {shown.map((entry) => (
          <MediaTile
            key={entry.uri}
            round={category === "artists"}
            title={entry.name}
            subtitle={category === "artists" ? undefined : entitySubtitle(entry, category)}
            image={entry.coverUri}
            openLabel={t("search.open", { name: entry.name })}
            onOpen={() => onOpen(entry, category)}
          />
        ))}
      </div>
    </section>
  );
}
