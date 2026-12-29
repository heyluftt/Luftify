import { useEffect, useRef, useState } from "react";

import { t } from "../../i18n";
import { preloadAllPages } from "../../pages/lazyPages";
import { usePlayerStore } from "../../stores/playerStore";
import { usePlaylistUsage } from "../home/usePlaylistUsage";
import { usePlaylistLibrary } from "../library/libraryQueries";
import { motionLevel } from "../motion/motionLevel";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { useLibraryWarmup } from "../setup/useLibraryWarmup";
import { askOnFirstClose, type SetupStep } from "./setupMarker";
import { useSetupSteps } from "./useSetupSteps";
import { useSignIn } from "./useSignIn";

/** The regions of the app, in the order they are built up. */
export const START_PARTS = ["nav", "library", "player", "main"] as const;
export type StartPart = (typeof START_PARTS)[number];
export type SetupScreen = "welcome" | "waiting" | "premium" | SetupStep;
/** leaving: app turns to the front */
export type StartStage = "pending" | SetupScreen | "loading" | "leaving" | "done";

/** At least this long between two regions, so each one is seen arriving. */
const PART_GAP_MS = 340;
/** Time for the last region's entrance before the start hands over. */
const SETTLE_MS = 900;
/** A normal start never waits longer than this for slow or missing data. */
const BOOT_CAP_MS = 7_000;
/** After a sign-in the library needs longer the first time. */
const SIGNED_IN_CAP_MS = 25_000;
const PENDING_CAP_MS = 4_000;
const PLAYER_WAIT_MS = 2_500;
/** see start-setup.css */
const TURN_MS = { full: 1_350, subtle: 700, off: 300 };

/**
 * Drives the start (DESIGN.md, "Umriss"): the app lies there as an outline
 * and each region appears when its data has arrived. Without an account the
 * welcome asks for the Spotify sign-in first; the first start of an account
 * on this PC also waits for the library setup (useLibraryWarmup).
 */
export function useStartFlow() {
  const { localPhase, credentialsPresent, mockMode } = usePlaybackEngine();
  const signIn = useSignIn();
  const warmup = useLibraryWarmup();
  const library = usePlaylistLibrary();
  const usage = usePlaylistUsage();
  const playbackKnown = usePlayerStore((store) => store.playback !== undefined);

  const [finished, setFinished] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [shown, setShown] = useState<StartPart[]>([]);
  const [pendingTooLong, setPendingTooLong] = useState(false);
  const [playerWaited, setPlayerWaited] = useState(false);
  const [capped, setCapped] = useState(false);
  const [pagesLoaded, setPagesLoaded] = useState(false);
  const lastReveal = useRef(0);

  const statusKnown = mockMode || localPhase !== undefined || pendingTooLong;
  const needsLogin = !mockMode
    && localPhase !== undefined
    && !credentialsPresent
    && (localPhase === "needsLogin" || localPhase === "authenticating" || localPhase === "error");
  // stays while it checks again
  const premiumShown = useRef(false);
  const noPremium = !mockMode && (localPhase === "noPremium" || (premiumShown.current && localPhase === "connecting"));
  premiumShown.current = noPremium;
  const setup = useSetupSteps({
    signingIn: signIn.waiting,
    noAccount: needsLogin || noPremium,
    storedLibrary: Boolean(library.cache.data?.items.length),
    over: finished || leaving || dismissed,
  });
  const resuming = setup.resuming && credentialsPresent && !pendingTooLong;
  // After the start, a new account on this PC (switch, or a sign-in in
  // Settings) still gets its setup: the indicator alone, over the open app.
  const late = finished && warmup.visible;
  const stage: StartStage = late ? "loading"
    : finished ? "done"
    : leaving ? "leaving"
    : !statusKnown || resuming ? "pending"
    : signIn.waiting && !dismissed ? "waiting"
    : noPremium && !dismissed ? "premium"
    : needsLogin && !dismissed ? "welcome"
    : setup.step ?? "loading";
  const signedIn = setup.step !== undefined;
  /** The app is still an outline that builds up. */
  const loading = (stage === "loading" || stage === "leaving" || signedIn) && !finished;

  // Every page is loaded behind the indicator, so the first click on any of
  // them opens at once.
  useEffect(() => { void preloadAllPages().then(() => setPagesLoaded(true)); }, []);

  useEffect(() => {
    if (stage !== "pending") return;
    const timer = window.setTimeout(() => setPendingTooLong(true), PENDING_CAP_MS);
    return () => window.clearTimeout(timer);
  }, [stage]);

  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(() => setPlayerWaited(true), PLAYER_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [loading]);

  // The setup may take as long as it needs (it can be skipped); everything
  // else gives up waiting after a while and shows what is there.
  useEffect(() => {
    if (!loading || (warmup.visible && !signedIn)) return;
    const timer = window.setTimeout(() => setCapped(true), signedIn ? SIGNED_IN_CAP_MS : BOOT_CAP_MS);
    return () => window.clearTimeout(timer);
  }, [loading, warmup.visible, signedIn]);

  // On a PC without a stored library the list only counts once Spotify answered.
  const libraryReady = Boolean(library.view.data?.items) && !library.remote.isLoading;
  const setupSettled = mockMode || (warmup.decided && !warmup.visible);
  const ready: Record<StartPart, boolean> = {
    nav: true,
    library: libraryReady,
    player: playbackKnown || playerWaited,
    main: libraryReady && !usage.isPending && (setupSettled || signedIn) && pagesLoaded,
  };
  const next = START_PARTS[shown.length];
  const nextReady = next ? ready[next] || leaving || (capped && (signedIn || !warmup.visible)) : false;

  // the first part already comes while the browser is open
  useEffect(() => {
    if (stage === "waiting") setShown((current) => current.length ? current : ["nav"]);
  }, [stage]);

  useEffect(() => {
    if (!loading) return;
    if (!next) {
      if (signedIn || leaving) return;
      const timer = window.setTimeout(() => setFinished(true), SETTLE_MS);
      return () => window.clearTimeout(timer);
    }
    if (!nextReady) return;
    const wait = Math.max(0, PART_GAP_MS - (performance.now() - lastReveal.current));
    const timer = window.setTimeout(() => {
      lastReveal.current = performance.now();
      setShown((current) => current.includes(next) ? current : [...current, next]);
    }, leaving ? 60 : wait);
    return () => window.clearTimeout(timer);
  }, [loading, next, nextReady, signedIn, leaving]);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setFinished(true), TURN_MS[motionLevel()]);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    setup.finish();
    askOnFirstClose();
  };

  const share = warmup.progress.total > 0 ? warmup.progress.done / warmup.progress.total : 0;
  const progress = warmup.visible ? (warmup.phase === "playlists" ? .2 + share * .72 : .1)
    : next ? shown.length / START_PARTS.length
    : 1;
  const step = warmup.visible && warmup.phase === "playlists" && warmup.progress.total > 0
    ? t("start.step.playlist", { done: Math.min(warmup.progress.done + 1, warmup.progress.total), total: warmup.progress.total })
    : warmup.visible ? t("start.step.library")
    : next ? t(STEP_LABEL[next])
    : t("start.step.done");

  return {
    stage,
    signIn,
    setup,
    warmup: { ...warmup, offline: warmup.offline || (!warmup.decided && localPhase === "error") },
    /** The app behind is only its outline; false for a setup after the start. */
    ghost: !finished,
    shown,
    /** All regions are up; the indicator hands over to the search bar. */
    settled: stage === "loading" && !finished && !next,
    title: warmup.visible ? t("start.settingUp") : t("start.starting"),
    step,
    detail: warmup.visible && warmup.phase === "playlists" ? warmup.progress.current : undefined,
    progress,
    /** "Later": the app builds up without an account; Settings keeps the sign-in. */
    later: () => { setDismissed(true); setCapped(true); },
    leave,
    canSkip: warmup.visible && stage === "loading",
    /** During the setup the library rows appear one by one, as playlists get ready. */
    setupRows: warmup.visible && !finished && !leaving ? (warmup.phase === "playlists" ? warmup.progress.done : 0) : undefined,
  };
}

export type StartFlowState = ReturnType<typeof useStartFlow>;

const STEP_LABEL = {
  nav: "start.step.account",
  library: "start.step.library",
  player: "start.step.player",
  main: "start.step.home",
} as const;
