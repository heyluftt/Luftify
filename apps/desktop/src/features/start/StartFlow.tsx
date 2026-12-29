import { createPortal } from "react-dom";

import { SidebarBrandMark } from "../../components/sidebar/SidebarBrandMark";
import { t } from "../../i18n";
import { SkipButton } from "./SkipButton";
import { StartSetup } from "./StartSetup";
import { useStartFlow, type StartFlowState } from "./useStartFlow";
import { useSearchSlot, useStartScene, useStartSurface } from "./useStartSurface";

/** DESIGN.md, "Umriss": the setup for new accounts, else only the slim indicator */
export function StartFlow() {
  const flow = useStartFlow();
  const active = flow.stage !== "done";
  const setup = flow.stage !== "pending" && flow.stage !== "loading" && active;
  useStartSurface(active && flow.ghost, flow.shown, flow.setupRows !== undefined);
  useStartScene(active && flow.ghost, setup && flow.stage !== "leaving" ? flow.stage : undefined);

  if (!active) return null;
  return createPortal(
    <>
      {setup ? <StartSetup flow={flow} /> : <StartPill flow={flow} />}
      {flow.setupRows !== undefined && (
        // first row = liked songs
        <style>{`:root[data-start-setup] .sidebar-library-list > li:nth-child(n + ${flow.setupRows + 2}) { opacity: 0; transform: translateY(8px) scale(.9); }`}</style>
      )}
    </>,
    document.body,
  );
}

function StartPill({ flow }: { flow: StartFlowState }) {
  const slot = useSearchSlot(true);
  return (
    <div className="start-layer" data-form={flow.stage === "pending" || flow.settled ? "none" : "pill"} style={slot}>
      <section className="start-surface" role="status">
        <div className="start-pill">
          <span className="start-mark"><SidebarBrandMark /></span>
          <strong>{flow.title}</strong>
          <span className="start-step">
            {flow.step}{flow.detail && <em> · {flow.detail}</em>}
          </span>
          <span className="start-percent" aria-hidden="true">{Math.round(flow.progress * 100)} %</span>
        </div>
        <i className="start-fill" style={{ width: `${flow.progress * 100}%` }} aria-hidden="true" />
      </section>
      {flow.canSkip && <SkipButton className="text-button start-skip" onSkip={flow.warmup.skip} />}
    </div>
  );
}
