import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { desktopApi } from "../../services/desktopApi";
import type { MiniPlayerSettings, Settings } from "../../types/tauri";
import { DEFAULT_MINIPLAYER_SETTINGS } from "./miniplayerSettings";

type Changes = Partial<MiniPlayerSettings>;

export function useMiniPlayerSettings() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings, staleTime: 30_000 });
  const [changes, setChanges] = useState<Changes>({});
  const saved = query.data?.miniplayer;
  const { mutate, isPending } = useMutation({
    mutationFn: async (sent: Changes) => {
      const current = await desktopApi.settings();
      return desktopApi.saveMiniplayerSettings({ ...current.miniplayer, ...sent });
    },
    onSuccess: (next, sent) => {
      client.setQueryData<Settings>(["settings"], (current) => current
        ? { ...current, miniplayer: next }
        : current);
      setChanges((current) => withoutSaved(current, sent));
    },
    onError: () => {
      setChanges({});
      void client.invalidateQueries({ queryKey: ["settings"] });
    },
  });
  const ready = Boolean(saved);
  useEffect(() => {
    if (!ready || isPending || Object.keys(changes).length === 0) return;
    const timer = window.setTimeout(() => mutate(changes), 160);
    return () => window.clearTimeout(timer);
  }, [changes, mutate, isPending, ready]);
  const update = useCallback((patch: Changes) => {
    setChanges((current) => ({ ...current, ...patch }));
  }, []);
  const settings = useMemo<MiniPlayerSettings>(
    () => ({ ...(saved ?? DEFAULT_MINIPLAYER_SETTINGS), ...changes }),
    [changes, saved],
  );

  return { settings, ready, saving: isPending, update };
}

/** Edits made while saving stay pending. */
function withoutSaved(changes: Changes, sent: Changes): Changes {
  return Object.fromEntries(Object.entries(changes).filter(([key, value]) => sent[key as keyof Changes] !== value));
}
