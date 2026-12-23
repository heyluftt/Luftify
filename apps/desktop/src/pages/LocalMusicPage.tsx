import { useQuery } from "@tanstack/react-query";
import { Folder, FolderPlus, Play, RefreshCw, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { t } from "../i18n";
import { useRoomTransport } from "../features/listen-together/roomTransport";
import { addLocalMusicFolders, listLocalMusic, localTrackFolder, removeLocalMusicFolder, useLocalPlayback } from "../features/local-music/localMusic";

const PAGE_SIZE = 120;

export function LocalMusicPage() {
  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["localMusic"],
    queryFn: listLocalMusic,
    staleTime: 30_000,
    retry: false,
  });
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [folderBusy, setFolderBusy] = useState(false);
  const [folderError, setFolderError] = useState(false);
  const activeTrack = useLocalPlayback((state) => state.selection?.track);
  const play = useLocalPlayback((state) => state.play);
  const { inRoom } = useRoomTransport();
  const tracks = useMemo(() => {
    const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    return (data?.tracks ?? []).slice().sort((a, b) =>
      byName.compare(a.name, b.name) || byName.compare(a.relativePath, b.relativePath) || byName.compare(a.root, b.root),
    );
  }, [data]);
  const filtered = useMemo(() => {
    const terms = search.trim().toLowerCase().split(/\s+/);
    return tracks.filter((track) => {
      const path = track.relativePath.toLowerCase().replaceAll("_", " ");
      return terms.every((term) => path.includes(term));
    });
  }, [tracks, search]);

  async function changeFolders(remove?: string) {
    setFolderBusy(true);
    setFolderError(false);
    try {
      const changed = remove === undefined
        ? await addLocalMusicFolders()
        : await removeLocalMusicFolder(remove);
      if (changed) {
        const playback = useLocalPlayback.getState();
        if (remove !== undefined && playback.selection?.tracks.some((track) => track.root === remove)) {
          playback.stop();
        }
        setLimit(PAGE_SIZE);
        await refetch();
      }
    } catch {
      setFolderError(true);
    } finally {
      setFolderBusy(false);
    }
  }

  return (
    <div className="page local-music-page">
      <header className="page-heading split">
        <div className="library-heading-main">
          <h1>{t("localMusic.title")}</h1>
        </div>
        <div className="local-music-actions">
          <button type="button" className="secondary-button" disabled={folderBusy} onClick={() => void changeFolders()}>
            <FolderPlus size={16} aria-hidden="true" />
            {t("localMusic.addFolders")}
          </button>
          <button type="button" className="secondary-button" disabled={isFetching || folderBusy} onClick={() => void refetch()}>
            <RefreshCw size={16} aria-hidden="true" />
            {t("library.refresh")}
          </button>
        </div>
      </header>

      {!!data?.folders.length && (
        <ul className="local-music-folders" aria-label={t("localMusic.folders")}>
          {data.folders.map((folder) => (
            <li key={folder.path}>
              <Folder size={16} aria-hidden="true" />
              <span className="local-music-folder-path" title={folder.path}>{folder.path}</span>
              {!folder.readable && <span className="count-label">{t("localMusic.folderUnavailable")}</span>}
              <button
                type="button"
                className="icon-button"
                disabled={folderBusy}
                aria-label={t("localMusic.removeFolder", { path: folder.path })}
                title={t("localMusic.removeFolder", { path: folder.path })}
                onClick={() => void changeFolders(folder.path)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {folderError && <p role="alert">{t("localMusic.folderError")}</p>}

      <div className="local-music-toolbar">
        <label className="local-music-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label={t("localMusic.search")}
            placeholder={t("localMusic.search")}
            value={search}
            onChange={(event) => {
              setSearch(event.currentTarget.value);
              setLimit(PAGE_SIZE);
            }}
          />
        </label>
        {data && <span className="count-label" aria-live="polite">{t("localMusic.count", { n: filtered.length })}</span>}
      </div>

      {isLoading && <p role="status">{t("library.loading")}</p>}
      {isError && <p role="alert">{t("localMusic.scanError")}</p>}
      {data && !filtered.length && <p>{t(search.trim() ? "localMusic.noResults" : "localMusic.empty")}</p>}
      {inRoom && <p>{t("localMusic.room")}</p>}

      {!!filtered.length && (
        <ul className="local-music-list">
          {filtered.slice(0, limit).map((track, index) => (
            <li key={JSON.stringify([track.root, track.relativePath])}>
              <button
                type="button"
                className="local-music-track"
                aria-current={(activeTrack?.root === track.root && activeTrack.relativePath === track.relativePath) || undefined}
                disabled={inRoom || folderBusy}
                onClick={() => play(filtered, index)}
              >
                <Play size={16} aria-hidden="true" />
                <span className="local-music-track-copy">
                  <strong title={track.name}>{track.name}</strong>
                  <small title={track.root + " / " + track.relativePath}>{localTrackFolder(track)}</small>
                </span>
                <span className="count-label">{track.format.toUpperCase()}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {limit < filtered.length && (
        <button type="button" className="secondary-button" onClick={() => setLimit(limit + PAGE_SIZE)}>
          {t("localMusic.more")}
        </button>
      )}
    </div>
  );
}
