import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { useDayStart } from "../../hooks/useDayStart";
import { desktopApi } from "../../services/desktopApi";
import { createAnalyticsRange, previousAnalyticsRangeRequest } from "./analyticsRanges";
import type { AnalyticsRangeKey } from "./analyticsTypes";

export const LISTENING_OVERVIEW_QUERY_KEY = "listening-overview";

export function useListeningOverview(
  rangeKey: AnalyticsRangeKey,
  enabled: boolean,
  start?: number,
) {
  const client = useQueryClient();
  const today = useDayStart();
  const range = useMemo(() => createAnalyticsRange(rangeKey, undefined, undefined, start), [rangeKey, start, today]);
  const query = useQuery({
    queryKey: [LISTENING_OVERVIEW_QUERY_KEY, rangeKey, start ?? today],
    queryFn: () => desktopApi.getListeningOverview(
      createAnalyticsRange(rangeKey, undefined, undefined, start).request,
    ),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
    refetchInterval: enabled && start === undefined ? 60_000 : false,
  });

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let unlisten: UnlistenFn | undefined;
    void listen("analytics://changed", () => {
      void client.invalidateQueries({
        queryKey: [LISTENING_OVERVIEW_QUERY_KEY],
      });
    }).then((listener) => {
      if (disposed) listener();
      else unlisten = listener;
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [client, enabled]);

  return { query, range };
}

/** The period before, for the changes shown beside each number; none for "all". */
export function usePreviousOverview(rangeKey: AnalyticsRangeKey, enabled: boolean, start?: number) {
  const today = useDayStart();
  return useQuery({
    queryKey: [LISTENING_OVERVIEW_QUERY_KEY, rangeKey, start ?? today, "previous"],
    queryFn: () => desktopApi.getListeningOverview(previousAnalyticsRangeRequest(rangeKey, undefined, undefined, start)!),
    enabled: enabled && rangeKey !== "all",
    staleTime: 10 * 60_000,
    retry: 1,
  });
}
