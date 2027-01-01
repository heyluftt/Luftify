import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { desktopApi } from "../../services/desktopApi";
import type { AudioControlSettings, Settings } from "../../types/tauri";
import { DEFAULT_AUDIO_CONTROL_SETTINGS, setRuntimeAudioControlSettings } from "./audioControl";

export type AudioSaveState = "saved" | "saving" | "error";
type Patch = Partial<AudioControlSettings>;

const SAVE_DELAY_MS = 360;

export function useAudioDraft() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings });
  const [settings, setSettings] = useState<AudioControlSettings>(DEFAULT_AUDIO_CONTROL_SETTINGS);
  const [saveState, setSaveState] = useState<AudioSaveState>("saved");
  const draft = useRef(settings);
  const pending = useRef<Patch>({});
  const timer = useRef<number | undefined>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());

  const show = (next: AudioControlSettings) => {
    draft.current = next;
    setSettings(next);
  };

  useEffect(() => {
    if (query.data) show({ ...query.data.audioControl, ...pending.current });
  }, [query.data]);

  const save = async () => {
    const patch = { ...pending.current };
    const keys = Object.keys(patch) as Array<keyof AudioControlSettings>;
    if (keys.length === 0) return;
    try {
      await store(patch);
      for (const key of keys) if (pending.current[key] === patch[key]) delete pending.current[key];
      client.setQueryData<Settings>(["settings"], (current) => current
        ? { ...current, audioControl: { ...current.audioControl, ...patch } }
        : current);
      // else an older reload brings the old values back
      void client.invalidateQueries({ queryKey: ["settings"] });
      if ("enabled" in patch) void client.invalidateQueries({ queryKey: ["modules"] });
      if (Object.keys(pending.current).length === 0) setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  };
  const flush = () => {
    window.clearTimeout(timer.current);
    chain.current = chain.current.then(save);
  };

  useEffect(() => flush, []);

  const change = (patch: Patch) => {
    if (!query.data) return;
    Object.assign(pending.current, patch);
    const next = { ...draft.current, ...patch };
    show(next);
    setRuntimeAudioControlSettings(next);
    setSaveState("saving");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
  };

  return { settings, draft, change, saveState, ready: query.isSuccess };
}

async function store({ dsp, ...options }: Patch): Promise<void> {
  if (Object.keys(options).length === 0) {
    if (dsp) await desktopApi.saveDspSettings(dsp);
    return;
  }
  const current = await desktopApi.settings();
  await desktopApi.saveSettings({
    ...current,
    audioControl: { ...current.audioControl, ...options, ...(dsp && { dsp }) },
  });
}
