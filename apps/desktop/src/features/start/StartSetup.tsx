import { useEffect, useRef } from "react";

import { t } from "../../i18n";
import { StepLook } from "./steps/StepLook";
import { StepName } from "./steps/StepName";
import { StepPremium } from "./steps/StepPremium";
import { StepReady } from "./steps/StepReady";
import { StepWaiting } from "./steps/StepWaiting";
import { StepWelcome } from "./steps/StepWelcome";
import type { StartFlowState } from "./useStartFlow";

export function StartSetup({ flow }: { flow: StartFlowState }) {
  const { stage } = flow;
  // last step stays while it fades
  const last = useRef(stage);
  if (stage !== "leaving") last.current = stage;
  const step = last.current;
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = box.current?.querySelector<HTMLElement>("[data-first]") ?? box.current?.querySelector<HTMLElement>("h1");
    target?.focus({ preventScroll: true });
  }, [step]);

  return (
    <div className="start-setup" data-step={step} data-leaving={stage === "leaving" || undefined}>
      <div
        className="start-setup-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="start-title"
        inert={stage === "leaving"}
        ref={box}
        key={step}
      >
        {step === "welcome" && <StepWelcome signIn={flow.signIn} onLater={flow.later} />}
        {step === "waiting" && <StepWaiting signIn={flow.signIn} />}
        {step === "premium" && <StepPremium onLater={flow.later} />}
        {step === "name" && <StepName onOwn={flow.setup.claimProfile} onDone={flow.setup.next} />}
        {step === "look" && <StepLook onDone={flow.setup.next} />}
        {step === "ready" && <StepReady warmup={flow.warmup} onDone={flow.leave} />}
      </div>
      {flow.setup.step && <SetupStatus warmup={flow.warmup} />}
    </div>
  );
}

function SetupStatus({ warmup }: { warmup: StartFlowState["warmup"] }) {
  const { done, total } = warmup.progress;
  const over = warmup.decided && !warmup.visible;
  const all = over && (total > 0 ? done >= total : warmup.phase !== "library");
  const share = all ? 1 : total > 0 ? done / total : 0;
  return (
    <div className="start-status">
      <i
        role="progressbar"
        aria-label={t("start.settingUp")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share * 100)}
      ><i style={{ transform: `scaleX(${share})` }} /></i>
      <span>
        {over ? t(all ? "start.status.all" : "start.status.rest")
          : warmup.offline ? t("start.status.offline")
          : total > 0 ? t("start.status.playlists", { done, total })
          : t("start.status.library")}
      </span>
    </div>
  );
}
