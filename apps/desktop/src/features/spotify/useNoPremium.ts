import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { desktopApi } from "../../services/desktopApi";
import { LIBRESPOT_STATUS_QUERY_KEY, usePlaybackEngine } from "../playback/usePlaybackEngine";

/** account without Premium */
export function useNoPremium() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { localPhase, mockMode, username } = usePlaybackEngine();
  const recheck = useMutation({
    mutationFn: desktopApi.reconnectLibrespot,
    onSuccess: (status) => client.setQueryData(LIBRESPOT_STATUS_QUERY_KEY, status),
    onError: () => void client.invalidateQueries({ queryKey: LIBRESPOT_STATUS_QUERY_KEY }),
  });
  return {
    active: !mockMode && localPhase === "noPremium",
    account: username,
    checking: recheck.isPending,
    recheck: () => recheck.mutate(),
    otherAccount: () => navigate("/settings?focus=accounts"),
  };
}
