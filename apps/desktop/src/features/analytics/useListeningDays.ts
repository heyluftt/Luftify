import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useDayStart } from "../../hooks/useDayStart";
import { desktopApi } from "../../services/desktopApi";

export function useListeningDays(enabled: boolean) {
  const today = useDayStart();
  const offset = -new Date().getTimezoneOffset();
  return useQuery({
    queryKey: ["recap", "days", offset, today],
    queryFn: () => desktopApi.listeningDays(offset),
    enabled,
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
    retry: 1,
  });
}
