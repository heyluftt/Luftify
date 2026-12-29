import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { desktopApi } from "../../services/desktopApi";
import type { LibrespotStatus } from "../../types/tauri";
import { LIBRESPOT_STATUS_QUERY_KEY, usePlaybackEngine } from "../playback/usePlaybackEngine";
import { useSignIn } from "../start/useSignIn";

/** account without Premium */
export function useNoPremium() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { localPhase, credentialsPresent, mockMode, username } = usePlaybackEngine();
  const signIn = useSignIn();
  const recheck = useMutation({
    mutationFn: desktopApi.reconnectLibrespot,
    onSuccess: (status) => client.setQueryData(LIBRESPOT_STATUS_QUERY_KEY, status),
    onError: () => void client.invalidateQueries({ queryKey: LIBRESPOT_STATUS_QUERY_KEY }),
  });
  return {
    active: !mockMode && localPhase === "noPremium",
    account: username,
    checking: recheck.isPending || signIn.waiting,
    recheck: () => { if (credentialsPresent) recheck.mutate(); else signIn.start(); },
    otherAccount: () => {
      if (client.getQueryData<LibrespotStatus>(LIBRESPOT_STATUS_QUERY_KEY)?.bound === false) signIn.start();
      else navigate("/settings?focus=accounts");
    },
  };
}
