import { useState } from "react";
import { exitProps, usePresence } from "../../components/ui/usePresence";

/** queue and history share the frame, a swap skips exit and entrance */
export function useSidePanel(open: boolean, otherOpen: boolean) {
  const [last, setLast] = useState({ open, otherOpen });
  const [swapped, setSwapped] = useState(false);
  if (last.open !== open || last.otherOpen !== otherOpen) {
    setLast({ open, otherOpen });
    if (last.open !== open) setSwapped(open ? last.otherOpen : otherOpen);
  }

  const presence = usePresence(open);
  const closing = presence.closing && !swapped;
  return {
    mounted: open || closing,
    swapped,
    frame: { ...exitProps(closing), "data-swapped": swapped || undefined },
  };
}
