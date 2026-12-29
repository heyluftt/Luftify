import { useEffect, useState } from "react";
import { friendsApi } from "../../friends/friendsApi";

export type NameState = "idle" | "checking" | "free" | "taken" | "invalid" | "unknown";

export function useNameCheck(name: string, off: boolean) {
  const [answer, setAnswer] = useState<{ name: string; state: NameState }>({ name: "", state: "idle" });
  useEffect(() => {
    if (!name || off) return;
    let gone = false;
    const timer = window.setTimeout(() => {
      friendsApi.checkName(name).then(({ available, reason }) => available === null ? "unknown" as const
        : available ? "free" as const
        : reason === "friends.error.invalidProfile" ? "invalid" as const : "taken" as const, () => "unknown" as const)
        .then((state) => { if (!gone) setAnswer({ name, state }); });
    }, 350);
    return () => { gone = true; window.clearTimeout(timer); };
  }, [name, off]);
  const state: NameState = !name ? "idle" : answer.name === name ? answer.state : "checking";
  return { state, markTaken: () => setAnswer({ name, state: "taken" }) };
}
