import { memo, useState, type ReactNode } from "react";

interface Props { tab: string; active: boolean; live?: boolean; single?: boolean; children: ReactNode }

// hidden panes stand still, except with an upload (live)
export const StudioPane = memo(function StudioPane({ tab, active, single, children }: Props) {
  const [opened, setOpened] = useState(active);
  if (active && !opened) setOpened(true);
  return <div className="studio-pane" role="tabpanel" id={`studio-${tab}`} aria-labelledby={`studio-tab-${tab}`} hidden={!active} data-single={single ? "" : undefined}>
    {opened && children}
  </div>;
}, (before, now) => !before.active && !now.active && !before.live && !now.live);
