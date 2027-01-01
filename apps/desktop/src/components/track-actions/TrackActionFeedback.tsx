import { Check } from "lucide-react";
import type { useRunTrackAction } from "./useRunTrackAction";

export function TrackActionFeedback({ feedback }: Pick<ReturnType<typeof useRunTrackAction>, "feedback">) {
  if (!feedback) return null;
  return (
    <p className={`track-actions-feedback ${feedback.kind}`} role="status">
      {feedback.kind === "success" && <Check size={14} />}
      {feedback.text}
    </p>
  );
}
