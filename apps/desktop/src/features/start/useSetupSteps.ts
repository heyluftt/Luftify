import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";

import { desktopApi } from "../../services/desktopApi";
import { useFriends } from "../friends/useFriends";
import { usePlaybackEngine } from "../playback/usePlaybackEngine";
import { readSetupMark } from "../setup/setupMemory";
import { lookChosen, openStep, rememberStep, type SetupStep } from "./setupMarker";

const ORDER: readonly SetupStep[] = ["name", "look", "ready"];

/** after a new account signed in, or where it stopped last time */
export function useSetupSteps({ signingIn, noAccount, storedLibrary, over }: {
  signingIn: boolean;
  noAccount: boolean;
  storedLibrary: boolean;
  over: boolean;
}) {
  const { localReady, credentialsPresent, username } = usePlaybackEngine();
  const friends = useFriends();
  const settings = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings });
  const [step, setStep] = useState<SetupStep>();
  const [unfinished] = useState(() => openStep() !== undefined);
  const signedIn = useRef(false);
  // else the step closes itself
  const ownProfile = useRef(false);
  if (signingIn) signedIn.current = true;

  const goTo = (next: SetupStep | undefined) => {
    rememberStep(next);
    setStep(next);
  };

  const loaded = !friends.isPending && !settings.isPending;
  useLayoutEffect(() => {
    if (over || signingIn) return;
    if (noAccount) { setStep(undefined); return; }
    if (step) return;
    if (!signedIn.current) {
      // no need to wait for spotify here
      if (credentialsPresent && loaded) setStep(openStep());
      return;
    }
    if (!localReady || !username) return;
    signedIn.current = false;
    const known = storedLibrary || readSetupMark(username) === "done";
    const open = openStep() ?? (known ? undefined : "name");
    if (open) goTo(open);
  }, [over, signingIn, noAccount, storedLibrary, credentialsPresent, loaded, localReady, username, step]);

  const hasProfile = friends.data !== undefined && friends.data.connection !== "inactive";
  const theme = settings.data?.theme;
  const settled = step === "name" ? hasProfile && !ownProfile.current
    : step === "look" ? lookChosen() || (theme !== undefined && theme !== "dark")
    : false;
  // choosing must not close the step
  const entered = useRef<SetupStep | undefined>(undefined);
  useLayoutEffect(() => {
    const fresh = entered.current !== step;
    entered.current = step;
    if (!step) { ownProfile.current = false; return; }
    if (settled && (step === "name" || fresh)) goTo(ORDER[ORDER.indexOf(step) + 1]);
  }, [step, settled]);

  return {
    step,
    resuming: unfinished && !loaded && !step,
    next: () => { if (step) goTo(ORDER[ORDER.indexOf(step) + 1]); },
    finish: () => goTo(undefined),
    claimProfile: (own: boolean) => { ownProfile.current = own; },
  };
}
