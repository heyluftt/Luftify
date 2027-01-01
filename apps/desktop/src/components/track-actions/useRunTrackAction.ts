import { useState } from "react";
import { trackActionErrorMessage } from "./actionError";
import type { RunTrackAction } from "./trackActionTypes";

type Feedback = { kind: "success" | "error"; text: string };

/** `silent` ones just close the menu */
export function useRunTrackAction(silent: readonly string[] = [], close?: () => void) {
  const [pending, setPending] = useState<string>();
  const [feedback, setFeedback] = useState<Feedback>();
  const run: RunTrackAction = async (key, action, success) => {
    setPending(key);
    setFeedback(undefined);
    try {
      await action();
      if (silent.includes(key)) close?.();
      else setFeedback({ kind: "success", text: success });
    } catch (error: unknown) {
      setFeedback({ kind: "error", text: trackActionErrorMessage(error) });
    } finally {
      setPending(undefined);
    }
  };
  return { run, pending, feedback, clear: () => setFeedback(undefined) };
}
