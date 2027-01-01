import { Search, X } from "lucide-react";
import { useState } from "react";
import { t } from "../../i18n";
import type { MiniPlayerSettings } from "../../types/tauri";
import { PlaylistList, QueueList } from "./MiniPlayerBrowse";
import { MiniPlayerTuning } from "./MiniPlayerTuning";

export type MiniPlayerPanelView = "queue" | "playlists" | "tune";

const LISTS = [
  { view: "queue", label: "miniplayer.queue" },
  { view: "playlists", label: "library.playlists" },
] as const;

export function MiniPlayerPanel({ view, lists, settings, update, onView, close }: {
  view: MiniPlayerPanelView;
  lists: boolean;
  settings: MiniPlayerSettings;
  update: (patch: Partial<MiniPlayerSettings>) => void;
  onView: (view: MiniPlayerPanelView) => void;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  return (
    <section className="mini-panel" aria-label={t(view === "tune" ? "miniplayer.settingsTitle" : view === "queue" ? "miniplayer.queue" : "library.playlists")}>
      <header>
        {view === "tune" || !lists
          ? <strong>{t("miniplayer.settingsTitle")}</strong>
          : LISTS.map((list) => (
            <button type="button" key={list.view} aria-pressed={view === list.view} onClick={() => onView(list.view)}>{t(list.label)}</button>
          ))}
        <button type="button" className="mini-panel-close" aria-label={t("miniplayer.closePanel")} title={t("miniplayer.closePanel")} onClick={close}><X size={14} /></button>
      </header>
      {view === "playlists" && (
        <label className="mini-filter">
          <Search size={12} aria-hidden="true" />
          <input value={query} maxLength={60} autoComplete="off" spellCheck={false} aria-label={t("miniplayerUi.filterPlaylists")} placeholder={t("library.filter")} onChange={(event) => setQuery(event.currentTarget.value)} />
        </label>
      )}
      <div className="mini-panel-body">
        {view === "queue" && <QueueList />}
        {view === "playlists" && <PlaylistList query={query} close={close} />}
        {view === "tune" && <MiniPlayerTuning settings={settings} update={update} />}
      </div>
    </section>
  );
}
