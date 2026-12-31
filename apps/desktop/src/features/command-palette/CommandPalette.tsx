import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Search } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { usePresence } from "../../components/ui/usePresence";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import { useUiStore } from "../../stores/uiStore";
import type { ThemeMode } from "../../themes/theme";
import { DEFAULT_AUDIO_CONTROL_SETTINGS, useAudioControlSettings } from "../audio-control/audioControl";
import { artistOverviewQuery } from "../entities/catalogExtras";
import { usePlaybackConnected } from "../playback/usePlayback";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { usePlayerStore } from "../../stores/playerStore";
import { PALETTE_GROUP_LABEL, buildCommandCatalog, groupPaletteItems, moveSelection } from "./commandPaletteModel";
import { originalPaletteId, paletteUsageBoost, recentPaletteItems, rememberPaletteRun } from "./paletteHistory";
import { paletteIntents } from "./paletteIntents";
import { assemblePaletteItems, parsePaletteQuery } from "./paletteItems";
import { paletteActions } from "./paletteActions";
import { moveInGrid, type GridDirection } from "./paletteGrid";
import { PaletteNowPlaying } from "./PaletteNowPlaying";
import { PaletteRow } from "./PaletteRow";
import { PaletteTile } from "./PaletteTile";
import { PaletteTopHit } from "./PaletteTopHit";
import { mediaCanOpen, mediaCanQueue, type PaletteGroup, type PaletteItem } from "./paletteTypes";
import { parseSpotifyLink } from "../links/spotifyLink";
import { usePaletteLink } from "./usePaletteLink";
import { usePaletteMedia } from "./usePaletteMedia";
import { usePaletteRunner, type PaletteRunMode } from "./usePaletteRunner";

const FOCUSABLE =
  "button:not([disabled]):not([tabindex='-1']), input:not([disabled]), [tabindex]:not([tabindex='-1'])";
const JUMP_KEYS = new Set(["Home", "End", "PageDown", "PageUp"]);
const ARROW_KEYS = new Set(["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"]);
const TILE_GROUPS = new Set<PaletteGroup>(["recent", "suggested", "more"]);
const WIDE_GROUPS = new Set<PaletteGroup>(["top", "link", "intent", "search"]);
const TOP_GROUPS = new Set<PaletteGroup>(["top", "link"]);
const SURE_GROUPS = new Set<PaletteGroup>(["intent", "link", "commands", "top"]);
const WAIT_LIMIT_MS = 5_000;
// the backdrop needs --duration-normal
const FADE_MS = 240;
const MODE_KEYS: Record<PaletteRunMode, string[]> = { primary: ["↵"], open: ["⇧", "↵"], queue: ["key.ctrl", "↵"] };

export function CommandPalette() {
  const open = useUiStore((store) => store.commandPaletteOpen);
  const setOpen = useUiStore((store) => store.setCommandPaletteOpen);
  const { mounted: shown, closing } = usePresence(open, FADE_MS);
  const location = useLocation();
  const connected = usePlaybackConnected();
  // The palette stays mounted while closed; it follows playback only when open.
  const playback = usePlayerStore((store) => open ? store.playback : undefined);
  const audio = useAudioControlSettings();
  // Older stored settings can lack the DSP block; the palette must still open.
  const dsp = audio.dsp ?? DEFAULT_AUDIO_CONTROL_SETTINGS.dsp;
  const settings = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings, staleTime: 30_000, enabled: open });
  const run = usePaletteRunner();
  const queryClient = useQueryClient();
  const { localReady } = usePlaybackEngine();
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  /** Follows the row, not the index, once the user picked one: late Spotify results must not move it. */
  const [picked, setPicked] = useState<string | undefined>();
  /** Enter came before the hit */
  const [waiting, setWaiting] = useState<PaletteRunMode>();
  const [history, setHistory] = useState(0);
  /** Only keyboard moves scroll the list; hovering must not make it jump. */
  const keyboardMove = useRef(false);
  const pointer = useRef<string | undefined>(undefined);

  const { text, commandsOnly } = parsePaletteQuery(query);
  const link = useMemo(() => commandsOnly ? undefined : parseSpotifyLink(text), [commandsOnly, text]);
  const linked = usePaletteLink(link, open);
  const typed = useMemo(() => paletteIntents(text, playback, connected), [connected, playback, text]);
  const intents = link ? linked : typed;
  // "laut 40", "1:30" or a pasted link is an action, not something to look up.
  const media = usePaletteMedia(commandsOnly || intents.length > 0 ? "" : text, open, connected, Boolean(waiting));
  const searching = media.searching && !media.best;
  const catalog = useMemo(
    () => buildCommandCatalog({
      pathname: location.pathname,
      connected,
      soundEnabled: audio.enabled,
      ...(dsp.enabled ? { equalizerPresetId: dsp.presetId } : {}),
      roomPresetId: dsp.spatial?.enabled ? dsp.spatial.presetId : "direct",
      ...(settings.data?.theme ? { theme: settings.data.theme as ThemeMode } : {}),
      ...(playback ? { playback } : {}),
    }),
    [audio.enabled, connected, dsp, location.pathname, playback, settings.data?.theme],
  );
  // `history` changes after a run, so "Zuletzt" is current the next time.
  const items = useMemo(() => assemblePaletteItems({
    query,
    catalog,
    recent: open ? recentPaletteItems(catalog) : [],
    intents,
    suggested: media.suggested,
    library: media.library,
    spotify: media.spotify,
    best: media.best,
    bestIsOwn: media.bestIsOwn,
    searching,
    nowPlaying: Boolean(playback?.currentItem),
    boost: paletteUsageBoost(history),
  }), [catalog, history, intents, media.best, media.bestIsOwn, media.library, media.spotify, media.suggested, open, playback?.currentItem, query, searching]);
  const groups = useMemo(() => groupPaletteItems(items), [items]);
  const pickedIndex = picked ? items.findIndex((item) => item.id === picked) : -1;
  // a vague command never runs by itself
  const first = Math.max(0, items.findIndex((item) => item.group !== "commands-late" && item.group !== "commands-near"));
  const selected = pickedIndex >= 0 ? pickedIndex : first;
  const active = items[selected];
  // while it fades, the list stays as it was
  const live = { items, groups, active, searching };
  const seen = useRef(live);
  if (open) seen.current = live;
  const view = closing ? seen.current : live;

  const startQuery = useUiStore((store) => store.paletteQuery);
  useEffect(() => {
    if (!open) return;
    setQuery(startQuery);
    setPicked(undefined);
    pointer.current = undefined;
  }, [open, startQuery]);

  useEffect(() => {
    setPicked(undefined);
    setWaiting(undefined);
    pointer.current = undefined;
    if (results.current) results.current.scrollTop = 0;
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // without motion the field stays hidden a moment longer
    let triesLeft = 30;
    let focusTimer = 0;
    let inField = false;
    const focusInput = () => {
      input.current?.focus();
      inField = document.activeElement === input.current;
      if (!inField && --triesLeft > 0) focusTimer = window.requestAnimationFrame(focusInput);
    };
    focusTimer = window.requestAnimationFrame(focusInput);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        // The first Escape clears a typed query, the second closes.
        if (input.current?.value) setQuery("");
        else setOpen(false);
      } else if (!inField && event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
        // typed before the field had focus
        event.preventDefault();
        event.stopPropagation();
        setQuery((typed) => typed + event.key);
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown, true);
      previouslyFocused?.focus();
    };
  }, [open, setOpen]);

  useEffect(() => {
    if (!open || !active || !keyboardMove.current) return;
    keyboardMove.current = false;
    const list = results.current;
    const row = document.getElementById(`palette-option-${active.id}`);
    if (!list || !row) return;
    // Wrapping around lands on the very first or last row: show the list's
    // real start or end, heading and padding included, not the row flush
    // against the edge.
    if (selected === 0) {
      list.scrollTop = 0;
      return;
    }
    if (selected === items.length - 1) {
      list.scrollTop = list.scrollHeight;
      return;
    }
    // A group's first row brings its heading along.
    const grid = row.closest<HTMLElement>(".command-palette-grid");
    const first = grid?.firstElementChild as HTMLElement | null;
    if (first && row.offsetTop === first.offsetTop) grid?.previousElementSibling?.scrollIntoView?.({ block: "nearest" });
    row.scrollIntoView?.({ block: "nearest" });
  }, [open, active, selected, items.length]);

  const ready = !searching || Boolean(active && SURE_GROUPS.has(active.group));
  const confirm = (mode: PaletteRunMode) => {
    if (picked || ready) execute(active, mode);
    else setWaiting(mode);
  };
  const runWaiting = useRef<() => void>(() => undefined);
  runWaiting.current = () => {
    setWaiting(undefined);
    execute(active, waiting);
  };
  useEffect(() => {
    if (!waiting) return;
    if (!open) {
      setWaiting(undefined);
      return;
    }
    if (ready) {
      runWaiting.current();
      return;
    }
    const timer = window.setTimeout(() => runWaiting.current(), WAIT_LIMIT_MS);
    return () => window.clearTimeout(timer);
  }, [open, ready, waiting]);

  const topArtist = open && active?.group === "top" && active.icon === "artist" && active.action.kind === "media"
    && active.action.media.kind === "entity" ? active.action.media.entry.uri : undefined;
  useEffect(() => {
    if (topArtist && localReady) void queryClient.prefetchQuery({ ...artistOverviewQuery(topArtist), retry: false });
  }, [localReady, queryClient, topArtist]);

  if (typeof document === "undefined") return null;

  function execute(item: PaletteItem | undefined, how: PaletteRunMode = "primary") {
    if (!item || item.disabled) return;
    const mode = how === "queue" && !mediaCanQueue(item) ? "primary" : how === "open" && !mediaCanOpen(item) ? "primary" : how;
    rememberPaletteRun({ ...item, id: originalPaletteId(item.id) });
    setHistory((value) => value + 1);
    setOpen(false);
    void run(item, mode).catch(() => undefined);
  }

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (ARROW_KEYS.has(event.key)) {
      if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
      const field = event.currentTarget;
      if (event.key === "ArrowRight" && (field.selectionStart !== query.length || field.selectionEnd !== query.length)) return;
      const next = moveInGrid(gridBlocks(results.current, groups), selected, event.key as GridDirection);
      if (next === undefined) return;
      event.preventDefault();
      keyboardMove.current = true;
      setPicked(items[next]?.id);
      return;
    }
    if (JUMP_KEYS.has(event.key)) {
      if ((event.key === "Home" || event.key === "End") && query) return;
      event.preventDefault();
      const next = moveSelection(selected, items.length, event.key as Parameters<typeof moveSelection>[2]);
      keyboardMove.current = true;
      setPicked(items[next]?.id);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      confirm(modeOf(event));
      return;
    }
    if (event.key === "Tab" && dialog.current) {
      const focusable = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  const modeOf = (event: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): PaletteRunMode =>
    event.ctrlKey || event.metaKey ? "queue" : event.shiftKey ? "open" : "primary";
  const loaderBefore = view.groups.find((group) => group.group !== "commands")?.group;
  return createPortal(
    <div
      className={`command-palette-backdrop${open ? " is-open" : ""}`}
      role="presentation"
      aria-hidden={!open}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <div
        ref={dialog}
        className={`command-palette${open ? " is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="command-palette-title"
      >
        <form
          className="command-palette-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            confirm("primary");
          }}
        >
          {waiting ? <LoaderCircle size={24} className="is-spinning" aria-hidden="true" /> : <Search size={24} aria-hidden="true" />}
          <label className="sr-only" htmlFor="command-palette-input" id="command-palette-title">
            {t("command.searchOrRun")}
          </label>
          <input
            id="command-palette-input"
            ref={input}
            value={query}
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-results"
            aria-activedescendant={view.active ? `palette-option-${view.active.id}` : undefined}
            placeholder={t("command.placeholder")}
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={onInputKeyDown}
          />
          {commandsOnly && <span className="command-palette-scope">{t("command.commandsOnly")}</span>}
          <kbd>Esc</kbd>
        </form>

        <div
          id="command-palette-results"
          ref={results}
          className="command-palette-results"
          role="listbox"
          aria-label={t("command.commands")}
        >
          {!text && shown && <PaletteNowPlaying />}
          {view.items.length === 0 && <p className="command-palette-empty">{t("command.empty")}</p>}
          {view.groups.map((group) => (
            <section key={group.group} className="command-palette-group" aria-label={t(PALETTE_GROUP_LABEL[group.group])}>
              {view.searching && group.group === loaderBefore && <SearchingCard />}
              {group.group !== "search" && !TOP_GROUPS.has(group.group) && <h2>{t(PALETTE_GROUP_LABEL[group.group])}</h2>}
              <div className={`command-palette-grid${TILE_GROUPS.has(group.group) ? (commandsOnly ? "" : " is-tiles") : WIDE_GROUPS.has(group.group) ? " is-wide" : ""}`}>
                {group.items.map((item) => {
                  const shared = {
                    item,
                    active: item === view.active,
                    onHover: (event: ReactMouseEvent) => {
                      // rows sliding under a resting mouse also fire mousemove
                      const before = pointer.current;
                      pointer.current = `${event.screenX},${event.screenY}`;
                      if (before && before !== pointer.current && item !== active) setPicked(item.id);
                    },
                    onRun: (event: ReactMouseEvent) => {
                      const mode = modeOf(event);
                      execute(item, mode === "primary" && item.icon === "artist" ? "open" : mode);
                    },
                  };
                  if (TOP_GROUPS.has(group.group)) return <PaletteTopHit key={item.id} {...shared} onAction={(mode) => execute(item, mode)} />;
                  return TILE_GROUPS.has(group.group) && !commandsOnly
                    ? <PaletteTile key={item.id} {...shared} />
                    : <PaletteRow key={item.id} {...shared} />;
                })}
              </div>
            </section>
          ))}
        </div>

        <footer className="command-palette-footer">
          <span className="command-palette-tip">
            {text ? <><kbd>&gt;</kbd> {t("command.commandsOnly")}</> : t("command.tip")}
          </span>
          <span className="command-palette-keys">
            {paletteActions(view.active).map(({ mode, label }) => (
              <span key={mode}>{MODE_KEYS[mode].map((key) => <kbd key={key}>{key === "key.ctrl" ? t(key) : key}</kbd>)} {label}</span>
            ))}
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

function SearchingCard() {
  return (
    <div className="command-palette-loading" role="status" aria-label={t("command.searching")}>
      <span className="skeleton" />
      <span className="skeleton" />
      <span className="skeleton" />
      <span className="skeleton" />
      <span className="skeleton" />
    </div>
  );
}

function gridBlocks(list: HTMLElement | null, groups: Array<{ items: PaletteItem[] }>) {
  const grids = list?.querySelectorAll(".command-palette-grid") ?? [];
  return groups.map(({ items }, index) => {
    const grid = grids[index];
    const columns = grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 1;
    return { count: items.length, columns };
  });
}
