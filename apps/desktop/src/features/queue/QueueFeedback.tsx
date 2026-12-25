import { CircleAlert, ListMusic } from "lucide-react";
import { StateView } from "../../components/ui/StateView";
import { t } from "../../i18n";

type QueueFeedbackKind =
  | "connecting"
  | "loading"
  | "unavailable"
  | "error"
  | "empty";

interface QueueFeedbackProps {
  kind: QueueFeedbackKind;
  compact?: boolean;
  onRetry?: (() => void) | undefined;
}

function feedbackCopy(kind: QueueFeedbackKind): { title: string; detail?: string } {
  if (kind === "unavailable") {
    return { title: t("queue.feedback.unavailable"), detail: t("queue.feedback.unavailableDetail") };
  }
  return { title: t(`queue.feedback.${kind}`) };
}

export function QueueFeedback({
  kind,
  onRetry,
}: QueueFeedbackProps) {
  const copy = feedbackCopy(kind);
  const loading = kind === "connecting" || kind === "loading";

  return (
    <StateView
      className="queue-feedback"
      kind={loading ? "loading" : kind === "empty" ? "empty" : "error"}
      icon={kind === "empty" ? ListMusic : CircleAlert}
      title={copy.title}
      detail={copy.detail}
      onRetry={onRetry}
    />
  );
}
