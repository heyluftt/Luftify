import { useEffect, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type WheelEventHandler } from "react";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import type { MiniPlayerForm } from "../../types/tauri";
import { MiniCover } from "./MiniCover";
import { MiniLyric } from "./MiniLyric";
import { MiniPlayerControls } from "./MiniPlayerControls";
import { MiniPlayerLock } from "./MiniPlayerLock";
import { MiniPlayerPanel, type MiniPlayerPanelView } from "./MiniPlayerPanel";
import { MiniLocalProgress, MiniPlayerProgress } from "./MiniPlayerProgress";
import { MiniPlayerTools } from "./MiniPlayerTools";
import { startMiniPlayerDrag, usePersistMiniPlayerPosition } from "./miniplayerWindow";
import { useMiniPlayerSettings } from "./useMiniPlayerSettings";
import { useMiniSource } from "./useMiniSource";
import { useMiniVolume } from "./useMiniVolume";

const COVER_SIZE = { bar: "small", card: "large", cover: "feature" } as const;

export function MiniPlayer() {
  const { settings, update } = useMiniPlayerSettings();
  const source = useMiniSource();
  const volume = useMiniVolume(source.local);
  const [view, setView] = useState<MiniPlayerPanelView | null>(null);
  const form: MiniPlayerForm = settings.form in COVER_SIZE ? settings.form : "card";
  const lists = source.kind === "spotify";
  const panel = settings.clickThrough || (view !== "tune" && !lists) ? null : view;
  const open = panel !== null;
  useEffect(() => {
    void desktopApi.setMiniplayerExpanded(open).catch(() => setView(null));
  }, [open]);
  useEffect(() => { if (panel === null) setView(null); }, [panel]);
  usePersistMiniPlayerPosition();
  useKeepMiniPlayerInPlace();
  useEffect(() => {
    document.documentElement.classList.add("miniplayer-root");
    document.body.classList.add("miniplayer-body");
    return () => {
      document.documentElement.classList.remove("miniplayer-root");
      document.body.classList.remove("miniplayer-body");
    };
  }, []);

  // The window only has focus after a click into it, so these never steal
  // keys from a game: space plays or pauses, arrows skip.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      setView(null);
      return;
    }
    if (event.target instanceof Element && event.target.closest("input, textarea, [role='slider']")) return;
    const step = event.code === "Space" ? "playPause" : event.key === "ArrowRight" ? "next" : event.key === "ArrowLeft" ? "previous" : undefined;
    if (!step) return;
    event.preventDefault();
    if (source.can[step]) source.act(step);
  };

  const onMouseDown = (event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0 || (event.target instanceof Element && event.target.closest("button, input, label"))) return;
    event.preventDefault();
    if (event.detail === 2) void desktopApi.showMainWindow();
    else void startMiniPlayerDrag().catch(console.error);
  };

  const title = source.title ?? t("player.noTrack");
  return (
    <main
      className={panel === "tune" ? "mini-app is-tuning" : "mini-app"}
      data-form={form}
      onKeyDown={onKeyDown}
      style={{
        "--mini-opacity": settings.opacityPercent / 100,
        width: `${100 / settings.scale}%`,
        height: `${100 / settings.scale}%`,
        transform: `scale(${settings.scale})`,
      } as CSSProperties}
      aria-label={t("miniplayer.controls")}
    >
      <div
        className="mini-card"
        data-awake={open || volume.open || undefined}
        data-paused={!source.playing || undefined}
        onMouseDown={onMouseDown}
        onWheel={volume.onWheel as unknown as WheelEventHandler<HTMLDivElement>}
      >
        <MiniCover songKey={source.songKey} title={title} image={source.cover} size={COVER_SIZE[form]} />
        <div className="mini-copy">
          <strong title={source.title}>{title}</strong>
          <span>{source.artists}</span>
        </div>
        {settings.lyrics && !source.local && <MiniLyric />}
        <MiniPlayerControls source={source} volume={volume} listOpen={panel === "queue" || panel === "playlists"} onList={() => setView(open && panel !== "tune" ? null : "queue")} />
        {source.local ? <MiniLocalProgress local={source.local} /> : <MiniPlayerProgress seekable={source.can.seek} />}
        {settings.clickThrough
          ? <MiniPlayerLock />
          : <MiniPlayerTools tuning={panel === "tune"} onTune={() => setView(panel === "tune" ? null : "tune")} onHide={() => { setView(null); void desktopApi.hideMiniplayer(); }} />}
      </div>
      {panel && <MiniPlayerPanel view={panel} lists={lists} settings={settings} update={update} onView={setView} close={() => setView(null)} />}
    </main>
  );
}

/**
 * The window is exactly as large as the player, so nothing may scroll. CSS
 * already stops wheel scrolling, but focusing a control (or a list row)
 * while the window is resizing still scrolls the page programmatically and
 * pushed the player out of view; any such offset is undone at once.
 */
function useKeepMiniPlayerInPlace() {
  useEffect(() => {
    const reset = (event: Event) => {
      const target = event.target;
      const element = target === document ? document.scrollingElement : target;
      if (!(element instanceof HTMLElement)) return;
      if (element.closest(".mini-panel-body")) return;
      if (element.scrollTop !== 0 || element.scrollLeft !== 0) {
        element.scrollTop = 0;
        element.scrollLeft = 0;
      }
    };
    document.addEventListener("scroll", reset, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", reset, { capture: true });
  }, []);
}
