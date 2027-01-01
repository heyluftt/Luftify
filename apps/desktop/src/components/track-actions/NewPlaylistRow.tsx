import type { EntitySummary } from "@luft/protocol-types";
import { LoaderCircle, Plus } from "lucide-react";
import { useState } from "react";
import { usePlaylistActions } from "../../features/playlists/usePlaylistActions";
import { t } from "../../i18n";

const MAX_NAME = 100;

export function NewPlaylistRow({ suggestion, disabled, onCreated }: {
  suggestion: string;
  disabled: boolean;
  onCreated: (playlist: EntitySummary) => void;
}) {
  const { create } = usePlaylistActions();
  const [name, setName] = useState<string>();
  const trimmed = name?.trim();

  if (name === undefined) {
    return (
      <button type="button" className="track-playlist-new" disabled={disabled} onClick={() => setName(suggestion.trim())}>
        <Plus size={16} aria-hidden="true" />
        {t("playlists.new")}
      </button>
    );
  }
  return (
    <form
      className="track-playlist-create"
      onSubmit={(event) => {
        event.preventDefault();
        if (!trimmed || create.isPending) return;
        void create.mutateAsync({ name: trimmed, collaborative: false }).then((uri) => {
          setName(undefined);
          onCreated({ uri, name: trimmed, canModify: true });
        }, () => undefined);
      }}
    >
      <input
        autoFocus
        value={name}
        maxLength={MAX_NAME}
        autoComplete="off"
        disabled={create.isPending}
        placeholder={t("playlists.namePlaceholder")}
        aria-label={t("playlists.name")}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setName(event.currentTarget.value)}
      />
      <button type="submit" className="primary-button" disabled={!trimmed || create.isPending} aria-busy={create.isPending}>
        {create.isPending ? <LoaderCircle size={15} className="spin" /> : t("playlists.create")}
      </button>
      {create.isError && <small role="alert">{t("playlists.failed")}</small>}
    </form>
  );
}
