import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { t, type MessageKey } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import { LIBRESPOT_STATUS_QUERY_KEY } from "../playback/usePlaybackEngine";

const LOGIN_KEY = ["spotify-login"] as const;

const messageOf = (error: unknown) => typeof error === "string" ? error
  : error && typeof error === "object" && "message" in error ? String(error.message) : "";

export function signInErrorText(message: string | null | undefined): string | undefined {
  if (!message) return undefined;
  const key = /start\.error\.\w+/.exec(message)?.[0];
  if (key === "start.error.cancelled") return undefined;
  return (key && t(key as MessageKey)) || t("start.error.generic");
}

export function useSignIn() {
  const client = useQueryClient();
  const status = useQuery({ queryKey: LIBRESPOT_STATUS_QUERY_KEY, queryFn: desktopApi.librespotStatus, staleTime: 2_000 });
  const phase = status.data?.phase;
  const login = useMutation({
    mutationKey: LOGIN_KEY,
    mutationFn: desktopApi.startLibrespotLogin,
    onSuccess: (next) => {
      client.setQueryData(LIBRESPOT_STATUS_QUERY_KEY, next);
      void client.invalidateQueries({ queryKey: ["librespot-accounts"] });
      void client.invalidateQueries({ queryKey: ["playback"] });
      void client.invalidateQueries({ queryKey: ["library"] });
    },
    onError: () => void client.invalidateQueries({ queryKey: LIBRESPOT_STATUS_QUERY_KEY }),
  });
  const cancel = useMutation({
    mutationFn: desktopApi.cancelLibrespotLogin,
    onSuccess: (next) => client.setQueryData(LIBRESPOT_STATUS_QUERY_KEY, next),
  });
  // also when another place started it
  const running = useIsMutating({ mutationKey: LOGIN_KEY }) > 0;
  const waiting = running || phase === "authenticating";

  return {
    waiting,
    /** The browser is done, the session is on its way. */
    connecting: running && (phase === "connecting" || phase === "ready"),
    cancelling: cancel.isPending,
    error: waiting ? undefined
      : login.isError ? signInErrorText(messageOf(login.error))
      : phase === "error" ? signInErrorText(status.data?.message ?? "error")
      : phase === "needsLogin" && status.data?.message?.includes("start.error.") ? signInErrorText(status.data.message) : undefined,
    start: () => { if (!waiting) login.mutate(); },
    cancel: () => { if (!cancel.isPending) cancel.mutate(); },
    reopen: () => void desktopApi.reopenLibrespotLogin().catch(() => undefined),
    copyLink: async () => {
      const url = await desktopApi.librespotLoginUrl().catch(() => null);
      if (!url) return false;
      return navigator.clipboard.writeText(url).then(() => true, () => false);
    },
  };
}

export type SignIn = ReturnType<typeof useSignIn>;
