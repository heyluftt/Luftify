import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileUp, Trash2 } from "lucide-react";
import { useState } from "react";
import { appLanguage, t } from "../../i18n";
import { LISTENING_OVERVIEW_QUERY_KEY } from "../analytics/useListeningOverview";
import {
  SPOTIFY_HISTORY_QUERY_KEY,
  importSpotifyHistory,
  removeSpotifyHistory,
  spotifyHistoryStatus,
  type HistoryImport,
} from "./spotifyHistory";

const count = (value: number) => value.toLocaleString(appLanguage() === "en" ? "en-GB" : "de-DE");
const month = (at: number) => new Date(at).toLocaleDateString(appLanguage(), { month: "short", year: "numeric" });

function resultText(result: HistoryImport): string | null {
  switch (result.outcome) {
    case "cancelled":
      return null;
    case "basicOnly":
      return t("settings.history.basicOnly");
    case "noHistory":
      return t("settings.history.noHistory");
    case "unreadable":
      return t("settings.history.unreadable");
    case "imported": {
      const known = result.alreadyKnown + result.overlapping;
      if (result.imported === 0) return t("settings.history.nothingNew");
      const imported = t("settings.history.imported", { n: count(result.imported) });
      return known > 0 ? `${imported} ${t("settings.history.known", { n: count(known) })}` : imported;
    }
  }
}

export function SpotifyHistoryImport() {
  const client = useQueryClient();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const status = useQuery({ queryKey: SPOTIFY_HISTORY_QUERY_KEY, queryFn: spotifyHistoryStatus });
  const refresh = () => {
    void client.invalidateQueries({ queryKey: SPOTIFY_HISTORY_QUERY_KEY });
    void client.invalidateQueries({ queryKey: [LISTENING_OVERVIEW_QUERY_KEY] });
    void client.invalidateQueries({ queryKey: ["recap"] });
  };
  const run = useMutation({
    mutationFn: importSpotifyHistory,
    onMutate: () => setNote(null),
    onSuccess: (result) => {
      const text = resultText(result);
      setNote(text ? { text, ok: result.outcome === "imported" } : null);
      if (result.outcome === "imported") refresh();
    },
    onError: () => setNote({ text: t("settings.history.error"), ok: false }),
  });
  const remove = useMutation({
    mutationFn: removeSpotifyHistory,
    onMutate: () => setNote(null),
    onSuccess: () => {
      setConfirmRemove(false);
      setNote({ text: t("settings.history.removed"), ok: true });
      refresh();
    },
    onError: () => setNote({ text: t("settings.history.removeError"), ok: false }),
  });

  const stored = status.data && status.data.plays > 0 ? status.data : null;
  const busy = run.isPending || remove.isPending;

  return (
    <>
      <div className="settings-analytics-actions">
        <button type="button" className="settings-analytics-link settings-analytics-import" disabled={busy} onClick={() => run.mutate()}>
          <span className="setting-icon"><FileUp aria-hidden="true" /></span>
          <span>
            <strong>{run.isPending ? t("settings.history.importing") : t("settings.history.import")}</strong>
            <small>
              {stored && stored.firstMs !== null && stored.lastMs !== null
                ? t("settings.history.status", { n: count(stored.plays), from: month(stored.firstMs), to: month(stored.lastMs) })
                : t("settings.history.importHint")}
            </small>
          </span>
        </button>

        {stored && !confirmRemove && (
          <button type="button" className="settings-analytics-clear" disabled={busy} onClick={() => setConfirmRemove(true)}>
            <Trash2 aria-hidden="true" />
            <span>
              <strong>{t("settings.history.remove")}</strong>
            </span>
          </button>
        )}
        {stored && confirmRemove && (
          <div className="settings-analytics-confirmation" role="alert">
            <span>
              <strong>{t("settings.history.confirm")}</strong>
              <small>{t("settings.history.confirmHint")}</small>
            </span>
            <div>
              <button type="button" className="text-button" disabled={remove.isPending} onClick={() => setConfirmRemove(false)}>
                {t("close.cancel")}
              </button>
              <button type="button" className="secondary-button danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
                {remove.isPending ? t("settings.history.removing") : t("settings.history.removeNow")}
              </button>
            </div>
          </div>
        )}
      </div>

      {note && (
        <p className={`settings-analytics-status ${note.ok ? "success" : "error"}`} role={note.ok ? "status" : "alert"}>
          {note.text}
        </p>
      )}
    </>
  );
}
