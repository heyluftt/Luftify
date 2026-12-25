import { Library, LoaderCircle } from "lucide-react";
import { StateView } from "../../components/ui/StateView";
import { libraryPhaseLabel, type LibraryPhase } from "./libraryState";

export function LibraryStatus({ phase }: { phase: LibraryPhase }) {
  if (phase === "ready") return null;

  return (
    <span className={`library-status ${phase}`} role="status" aria-live="polite">
      {phase === "refreshing-cache" && <LoaderCircle size={13} />}
      {libraryPhaseLabel(phase)}
    </span>
  );
}

export function LibraryPlaceholder({ phase }: { phase: LibraryPhase }) {
  if (phase === "error" || phase === "needs-login") {
    return <StateView compact kind={phase === "error" ? "error" : "empty"} icon={Library} title={libraryPhaseLabel(phase)} />;
  }

  return <StateView compact kind="loading" title={libraryPhaseLabel(phase)} />;
}
