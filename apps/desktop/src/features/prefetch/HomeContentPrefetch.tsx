import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { desktopApi } from "../../services/desktopApi";
import { useStarting } from "../../layouts/useStarting";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { initializeMixLibrary, useMixLibrary } from "../discovery/mixLibrary";
import { refreshMixes } from "../discovery/refreshMixes";
import { NEW_RELEASES_KEY, useHomeNewReleases } from "../home/useHomeNewReleases";

// nach mitternacht gibts neue mixe, auch wenn die app einfach offen bleibt
const LOOK_AGAIN_MS = 30 * 60_000;

// Runs only in the main window and shares the page's cache/in-flight requests.
export function HomeContentPrefetch() {
  useEffect(() => { void initializeMixLibrary().catch(() => {}); }, []);
  const libraryReady = useMixLibrary((store) => store.ready);
  const client = useQueryClient();
  const { localReady, engineReady } = usePlaybackEngine();
  const settings = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings, staleTime: 30_000 });
  const [settled, setSettled] = useState(false);
  const starting = useStarting();
  const ready = engineReady && !starting;
  useEffect(() => {
    setSettled(false);
    if (!ready) return;
    const timer = window.setTimeout(() => setSettled(true), 8_000);
    return () => window.clearTimeout(timer);
  }, [ready]);
  const releases = useHomeNewReleases(settled, false);
  const canDiscover = libraryReady && localReady && settings.data?.listeningAnalyticsEnabled === true;
  const [releasesDone, setReleasesDone] = useState(false);
  useEffect(() => { if (settled && !releases.isFetching) setReleasesDone(true); }, [settled, releases.isFetching]);
  const start = canDiscover && releasesDone;
  useEffect(() => {
    if (!start) return;
    const controller = new AbortController();
    const look = () => {
      void refreshMixes({ signal: controller.signal })
        .then((changed) => { if (changed) void client.invalidateQueries({ queryKey: NEW_RELEASES_KEY }); })
        .catch(() => undefined);
    };
    look();
    const timer = window.setInterval(look, LOOK_AGAIN_MS);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [start, client]);
  return null;
}
