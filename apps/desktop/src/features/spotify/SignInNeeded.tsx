import { useQuery } from "@tanstack/react-query";
import { LogIn } from "lucide-react";
import { StateView } from "../../components/ui/StateView";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import type { LibrespotStatus } from "../../types/tauri";
import { HomeSignIn } from "../home/HomeSignIn";
import { LIBRESPOT_STATUS_QUERY_KEY } from "../playback/usePlaybackEngine";

/** never signed in, or the saved login was refused */
export function needsSignIn(status: Pick<LibrespotStatus, "phase" | "message"> | undefined): boolean {
  return status?.phase === "needsLogin"
    || status?.phase === "authenticating"
    || (status?.phase === "error" && Boolean(status.message?.includes("start.error.rejected")));
}

export function useNeedsSignIn(): boolean {
  const { data } = useQuery({ queryKey: LIBRESPOT_STATUS_QUERY_KEY, queryFn: desktopApi.librespotStatus, staleTime: 2_000 });
  return needsSignIn(data);
}

export function SignInNeeded() {
  return <StateView compact icon={LogIn} title={t("home.needsLogin")}><HomeSignIn /></StateView>;
}
