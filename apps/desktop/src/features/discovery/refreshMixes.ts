import { desktopApi } from "../../services/desktopApi";
import { usePlayerStore } from "../../stores/playerStore";
import { createAnalyticsRangeRequest } from "../analytics/analyticsRanges";
import { useTasteHides } from "../taste/tasteHides";
import { mixedToday, useAutoMixes, type AutoMix } from "./autoMixes";
import { buildMix, type MixContext } from "./buildMix";
import { createFeedbackLookup } from "./discoveryFeedback";
import { readDiscoveryLibrary } from "./discoveryLibrary";
import { artistKey } from "./discoveryRanking";
import { discoverySources } from "./discoverySources";
import { useMixLibrary } from "./mixLibrary";
import { planLanes, sameLane } from "./mixLanes";
import { mixContextUri } from "./mixPresentation";

const TOO_SHORT = 8;
const UNHEARD = 80;

interface Request {
  signal: AbortSignal;
  force?: boolean;
  /** also when today's are done */
  missing?: boolean;
  only?: string | undefined;
}

// eine richtung, für die sich nichts findet, nicht den ganzen tag suchen
const TRIES = 3;
const tries = new Map<string, number>();

let running: { done: Promise<boolean>; signal: AbortSignal } | undefined;

export function refreshMixes(request: Request): Promise<boolean> {
  if (running && !running.signal.aborted && !request.missing) return running.done;
  const before = running?.done.catch(() => false) ?? Promise.resolve(false);
  const own = {
    signal: request.signal,
    done: before.then(() => refresh(request)).finally(() => {
      useAutoMixes.setState({ mixing: undefined });
      if (running === own) running = undefined;
    }),
  };
  running = own;
  return own.done;
}

async function refresh({ signal, force = false, missing = false, only }: Request): Promise<boolean> {
  const store = useAutoMixes.getState;
  const check = () => { if (signal.aborted) throw new DOMException("Cancelled", "AbortError"); };
  check();
  if (!force && !missing && !only && store().mixes.length && store().mixes.every((mix) => mixedToday(mix))) return false;
  useAutoMixes.setState({ mixing: only ?? store().mixes[0]?.id ?? "", failed: false });

  const taste = await desktopApi.tasteProfile();
  check();
  const library = await readDiscoveryLibrary(signal);
  const overview = await desktopApi.getListeningOverview(createAnalyticsRangeRequest("all", new Date(), 100));
  check();
  const hides = useTasteHides.getState();
  const muted = new Set(hides.artists.map(({ uri }) => uri));
  const lanes = planLanes(taste, { hidden: hides.directions, muted, library: library.artists });
  const current = (lane: { kind: AutoMix["kind"]; artists: string[] }) => store().mixes.find((mix) => sameLane(mix, lane));

  const feedback = createFeedbackLookup();
  const sources = discoverySources(signal);
  const heardArtists = new Set([...taste.heardArtists, ...library.artists.map(artistKey)]);
  const context = (own: string | undefined): MixContext => {
    const elsewhere = new Set([...store().mixes, ...useMixLibrary.getState().mixes]
      .filter(({ id }) => id !== own).flatMap(({ picks }) => picks.map(({ track }) => track.uri)));
    return {
      known: { artists: [...overview.topArtists.map(({ creator }) => creator), ...taste.artists, ...library.artists], heardArtists },
      heardArtists,
      previous: new Set(store().recent),
      penalty: feedback.penalty,
      usable: async (tracks) => {
        await feedback.load(tracks.map(({ uri }) => uri));
        check();
        return ({ uri, creators }) => !library.excluded.has(uri) && !elsewhere.has(uri) && !feedback.known(uri)
          && !creators.some((creator) => creator.uri && muted.has(creator.uri));
      },
    };
  };

  let changed = false;
  let failed = false;
  for (const lane of lanes) {
    const old = current(lane);
    if (only ? old?.id !== only : old && !force && mixedToday(old)) continue;
    const attempt = `${new Date().toDateString()} ${lane.kind} ${lane.lead[0] ?? ""}`;
    if (!force && !missing && !only && (tries.get(attempt) ?? 0) >= TRIES) continue;
    // was gerade läuft, bleibt
    if (old && !only && usePlayerStore.getState().playback?.contextUri === mixContextUri(old)) continue;
    useAutoMixes.setState({ mixing: old?.id ?? "" });
    try {
      const picks = await buildMix(lane, sources, context(old?.id), lane.kind === "all" ? library.candidates : []);
      check();
      if (picks.length < TOO_SHORT) throw new Error(`only ${picks.length} songs`);
      const mix: AutoMix = { id: crypto.randomUUID(), createdAt: Date.now(), name: "", pinned: false, picks, kind: lane.kind, lead: lane.lead, artists: lane.artists };
      const rest = store().mixes.filter(({ id }) => id !== old?.id);
      store().save({
        mixes: inOrder([...rest, mix], lanes),
        recent: [...picks.map(({ track }) => track.uri), ...store().recent],
      });
      changed = true;
    } catch (error) {
      check();
      failed = true;
      tries.set(attempt, (tries.get(attempt) ?? 0) + 1);
      console.warn("mix failed", lane.kind, error);
    }
  }
  if (!only) {
    const alive = store().mixes.filter((mix) => lanes.some((lane) => sameLane(mix, lane)));
    if (alive.length && alive.length < store().mixes.length) store().save({ mixes: alive });
  }
  if (changed) store().save({ unheard: unheardArtists(store().mixes, heardArtists) });
  useAutoMixes.setState({ failed: failed && !store().mixes.length });
  return changed;
}

function inOrder(mixes: AutoMix[], lanes: Parameters<typeof sameLane>[0][]): AutoMix[] {
  const place = (mix: AutoMix) => { const at = lanes.findIndex((lane) => sameLane(mix, lane)); return at < 0 ? lanes.length : at; };
  return [...mixes].sort((a, b) => place(a) - place(b));
}

function unheardArtists(mixes: AutoMix[], heard: ReadonlySet<string>): string[] {
  const queues = [...mixes].sort((a, b) => Number(b.kind === "new") - Number(a.kind === "new"))
    .map((mix) => mix.picks.map(({ track }) => track.creators[0]?.uri).filter((uri): uri is string => !!uri && !heard.has(uri)));
  const uris = new Set<string>();
  while (uris.size < UNHEARD && queues.some((queue) => queue.length)) {
    for (const queue of queues) for (const uri of queue.splice(0, 2)) uris.add(uri);
  }
  return [...uris].slice(0, UNHEARD);
}
