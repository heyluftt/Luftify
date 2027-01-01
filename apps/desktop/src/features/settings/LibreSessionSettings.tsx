import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ExternalLink, LogIn, LogOut, X } from "lucide-react";
import { LibrespotOutputSettings } from "./LibrespotOutputSettings";
import { LibrespotPlaybackQuality } from "./LibrespotPlaybackQuality";
import { LibrespotAccountSwitcher } from "./LibrespotAccountSwitcher";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import type {
  LibrespotStatus,
  LoudnessNormalization,
  StreamingQuality,
} from "../../types/tauri";
import { LIBRESPOT_STATUS_QUERY_KEY } from "../playback/usePlaybackEngine";
import { useSignIn, type SignIn } from "../start/useSignIn";
import { SettingsGroup } from "./SettingsPrimitives";

/** Libre account, output device and stream quality: the whole playback engine section. */
export function LibreSessionSection({
  outputDevice,
  quality,
  loudness,
  onOutputDevice,
  onQuality,
  onLoudness,
}: {
  outputDevice: string;
  quality: StreamingQuality;
  loudness: LoudnessNormalization;
  onOutputDevice: (device: string | null) => void;
  onQuality: (quality: StreamingQuality) => void;
  onLoudness: (loudness: LoudnessNormalization) => void;
}) {
  const client = useQueryClient();
  const outputs = useQuery({
    queryKey: ["audio-outputs"],
    queryFn: desktopApi.audioOutputs,
    staleTime: 8_000,
    retry: false,
  });
  const statusQuery = useQuery({
    queryKey: LIBRESPOT_STATUS_QUERY_KEY,
    queryFn: desktopApi.librespotStatus,
    refetchInterval: 2_000,
  });
  const signIn = useSignIn();
  const logout = useMutation({
    mutationFn: desktopApi.logoutLibrespot,
    onSuccess: (status) => {
      client.setQueryData(LIBRESPOT_STATUS_QUERY_KEY, status);
      void client.invalidateQueries({ queryKey: ["librespot-accounts"] });
      void statusQuery.refetch();
      return status;
    },
    onError: () => {
      void statusQuery.refetch();
    },
  });
  const status = statusQuery.data;
  const switching = status?.phase === "connecting" || signIn.waiting || logout.isPending;
  return (
    <SettingsGroup title={t("settings.engine.title")}>
      <LibrespotStatusPanel
        status={status}
        signIn={signIn}
        signingOut={logout.isPending}
        error={logout.isError ? t("settings.libre.signOutError") : logout.isSuccess ? undefined : signInError(status, signIn.error)}
        onLogin={() => { logout.reset(); signIn.start(); }}
        onLogout={() => logout.mutate()}
        switcher={(
          <LibrespotAccountSwitcher
            disabled={switching}
          />
        )}
      />
      <LibrespotOutputSettings
        selected={outputDevice}
        outputs={outputs.data ?? []}
        loading={outputs.isFetching}
        failed={outputs.isError}
        switching={switching}
        onRefresh={() => void outputs.refetch()}
        onSelect={onOutputDevice}
      />
      <LibrespotPlaybackQuality
        switching={switching}
        quality={quality}
        loudness={loudness}
        onQuality={onQuality}
        onLoudness={onLoudness}
      />
    </SettingsGroup>
  );
}

function LibrespotStatusPanel({
  status,
  signIn,
  signingOut,
  error,
  onLogin,
  onLogout,
  switcher,
}: {
  switcher: ReactNode;
  status: LibrespotStatus | undefined;
  signIn: SignIn;
  signingOut: boolean;
  error: string | undefined;
  onLogin: () => void;
  onLogout: () => void;
}) {
  const phase = status?.phase ?? "disconnected";
  const label = librespotPhaseLabel(phase);
  const canLogout = Boolean(status?.credentialsPresent) || phase === "ready";
  const pending = signIn.waiting || signingOut;
  return (
    <div className="settings-actions-panel">
      <div>
        <strong>{t("settings.libre.session", { label })}</strong>
        <small role={error ? "alert" : undefined}>
          {[error ?? librespotPhaseDetail(status), status?.username].filter(Boolean).join(" · ")}
        </small>
      </div>
      <div className="spotify-window-actions">
        {phase !== "ready" && phase !== "noPremium" && (
          <button type="button" className="secondary-button" disabled={pending || phase === "connecting"} onClick={onLogin}>
            <LogIn size={16} />{signIn.waiting || phase === "connecting" ? t("settings.libre.connecting") : t("settings.libre.signIn")}
          </button>
        )}
        {signIn.waiting && <>
          {!signIn.connecting && (
            <button type="button" className="secondary-button" onClick={signIn.reopen}>
              <ExternalLink size={16} />{t("start.reopen")}
            </button>
          )}
          <button type="button" className="secondary-button" disabled={signIn.cancelling} onClick={signIn.cancel}>
            <X size={16} />{t("start.cancel")}
          </button>
        </>}
        <button type="button" className="secondary-button danger" disabled={pending || !canLogout} onClick={onLogout}>
          <LogOut size={16} />{t("settings.libre.signOut")}
        </button>
        {switcher}
      </div>
    </div>
  );
}

function signInError(status: LibrespotStatus | undefined, error: string | undefined) {
  const lostConnection = status?.phase === "error" && !status.message?.includes("start.error.");
  return error && lostConnection ? t("settings.libre.failed") : error;
}

function librespotPhaseDetail(status: LibrespotStatus | undefined) {
  switch (status?.phase) {
    case undefined:
      return t("settings.libre.loading");
    case "ready":
      return status.username ? undefined : t("settings.libre.signedIn");
    case "authenticating":
      return t("start.browser");
    case "connecting":
      return t("settings.libre.connecting");
    case "noPremium":
      return t("start.premium.body");
    case "error":
      return t("settings.libre.failed");
    case "needsLogin":
      return t("start.hint");
    default:
      return undefined;
  }
}

function librespotPhaseLabel(phase: LibrespotStatus["phase"]) {
  switch (phase) {
    case "ready":
      return t("chip.ready");
    case "authenticating":
      return t("settings.libre.authenticating");
    case "connecting":
      return t("settings.libre.connectingPhase");
    case "needsLogin":
      return t("chip.needsLogin");
    case "error":
      return t("chip.error");
    case "noPremium":
      return t("chip.noPremium");
    default:
      return t("chip.disconnected");
  }
}
