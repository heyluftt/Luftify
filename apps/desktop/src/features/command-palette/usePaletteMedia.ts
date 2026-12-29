import type { SearchResult } from "@luft/protocol-types";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import { usePlaylistUsage } from "../home/usePlaylistUsage";
import { sortPlaylists } from "../library/libraryPresentation";
import { useLikedLibrary, useLikedTrackUris, usePlaylistLibrary } from "../library/libraryQueries";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { matchKey, matchesEveryWord } from "../textMatch";
import { matchScore } from "./commandPaletteModel";
import { SURE_SCORE, artistScore, rankKnown, songScore } from "./knownMusic";
import { paletteUsageBoost } from "./paletteHistory";
import { entityItem, likedItem, trackItem } from "./paletteMediaItems";
import type { PaletteItem } from "./paletteTypes";
import { useKnownMusic } from "./useKnownMusic";

const SEARCH_DEBOUNCE_MS = 120;
const SEARCH_LIMIT = 7;
const SUGGESTED = 12;
const LIBRARY_LIMIT = 4;

/** `hurry` skips the debounce */
export function usePaletteMedia(query: string, open: boolean, connected: boolean, hurry: boolean) {
  const { view } = usePlaylistLibrary(open);
  const usage = usePlaylistUsage(open);
  const liked = useLikedLibrary();
  const likedUris = useLikedTrackUris(open);
  const { localReady } = usePlaybackEngine();
  const trimmed = query.trim();
  const delayed = useDebouncedValue(trimmed, SEARCH_DEBOUNCE_MS);
  const debounced = hurry ? trimmed : delayed;
  const searchable = open && connected && isSearchable(debounced);

  const search = useQuery({
    queryKey: ["command-palette", "search", localReady ? "librespot" : "desktop", debounced],
    queryFn: ({ signal }) => desktopApi.search({ query: debounced, offset: 0, limit: SEARCH_LIMIT }, signal),
    enabled: searchable,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: false,
  });

  const playlists = view.data?.items;
  const likedTracks = liked.view.data?.items;
  const likedCount = likedUris.data?.length ?? liked.view.data?.total;
  const sorted = useMemo(
    () => playlists?.length ? sortPlaylists(playlists, "smart", usage.data ?? []) : [],
    [playlists, usage.data],
  );
  const known = useKnownMusic(open, likedTracks, sorted);
  const suggested = useMemo(
    () => sorted.slice(0, SUGGESTED).map((entry) => entityItem("suggested", "playlists", entry)),
    [sorted],
  );

  const data = trimmed ? search.data : undefined;
  const current = Boolean(data) && matchKey(data!.query) === matchKey(trimmed);

  const own = useMemo(() => {
    if (!trimmed) return [];
    const boost = paletteUsageBoost();
    const ranked: Array<{ item: PaletteItem; score: number }> = [];
    const add = (item: PaletteItem, score: number) => ranked.push({ item, score: score + (score >= SURE_SCORE ? boost(item.id) : 0) });
    if (likedCount !== 0 && matchesEveryWord(trimmed, t("library.liked"), "liked favoriten lieblingssongs")) {
      add(likedItem(likedCount), 65);
    }
    for (const { item, score } of rankKnown(known.artists, (artist) => artistScore(trimmed, artist), 2)) {
      if (score >= SURE_SCORE) add(entityItem("library", "artists", item.entry), score);
    }
    for (const { item, score } of rankKnown(known.songs, (song) => songScore(trimmed, song), LIBRARY_LIMIT)) {
      add(trackItem("library", item.track, item.context), score);
    }
    for (const { item, score } of rankKnown(playlists ?? [], (entry) => matchScore(trimmed, { label: entry.name, keywords: [] }), LIBRARY_LIMIT)) {
      if (score >= 35) add(entityItem("library", "playlists", item), score);
    }
    return ranked.sort((left, right) => right.score - left.score).slice(0, LIBRARY_LIMIT + 1);
  }, [known, likedCount, playlists, trimmed]);

  const spotify = useMemo(() => {
    if (!data) return [];
    // older answer: keep only what still fits the text
    return spotifyItems(data).filter((item) => current || matchesEveryWord(trimmed, item.label, item.subtitle));
  }, [current, data, trimmed]);

  const sure = own[0] && own[0].score >= SURE_SCORE ? own[0].item : undefined;
  const found = current ? spotify[0] : spotify.find((item) => matchScore(trimmed, { label: item.label, keywords: [] }) >= 80);
  const top = sure ?? found;
  // the known artist has no picture yet
  const best = top && !top.cover ? spotify.find((item) => item.id === top.id) ?? top : top;
  const ownIds = new Set(own.map(({ item }) => item.id));
  const failed = trimmed === debounced && (search.isError || search.fetchStatus === "paused");

  return {
    suggested,
    best,
    bestIsOwn: Boolean(sure),
    library: own.map(({ item }) => item),
    spotify: spotify.filter((item) => !ownIds.has(item.id)),
    /** no answer yet for exactly this text */
    searching: open && connected && isSearchable(trimmed) && !current && !failed,
  };
}

function isSearchable(text: string): boolean {
  return text.length >= 2 && !/^[+\-\d:% ]+$/.test(text);
}

/** top hit first, then two of each kind before the third */
function spotifyItems(data: SearchResult): PaletteItem[] {
  const items = [
    ...data.tracks.slice(0, SEARCH_LIMIT).map((track) => trackItem("songs", track)),
    ...[[0, 2], [2, 4]].flatMap(([from, to]) => (["artists", "albums", "playlists"] as const)
      .flatMap((kind) => data[kind].slice(from, to).map((entry) => entityItem("more", kind, entry)))),
  ];
  const top = data.topResultUri ? items.findIndex((item) => item.id.endsWith(`:${data.topResultUri}`)) : -1;
  if (top > 0) items.unshift(...items.splice(top, 1));
  return items;
}
