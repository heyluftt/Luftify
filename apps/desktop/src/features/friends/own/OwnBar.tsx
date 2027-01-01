import { useState } from "react";
import { accentColor, profileLook } from "../appearance";
import { Fold } from "../Fold";
import { DevicesPanel } from "../devices/DevicesPanel";
import { FriendsOwnerPanel } from "../FriendsOwnerPanel";
import type { FriendsControls, SocialSnapshot } from "../friendsTypes";
import { RecoveryCodePanel } from "../recovery/RecoveryCodePanel";
import { mainRole } from "../roles";
import { Medals } from "./Medals";
import { OwnHead } from "./OwnHead";
import { ProfileStudio } from "./ProfileStudio";
import { useProfileDraft } from "./useProfileDraft";
import { useThrottled } from "./useThrottled";
import { Visibility } from "./Visibility";

export type OwnPanel = "edit" | "medals" | "visibility" | "devices" | "luft";

export function OwnBar({ snapshot, controls, offline, panel, onPanel, focus, onOpenFriend, onProfile }: {
  snapshot: SocialSnapshot;
  controls: FriendsControls;
  offline: boolean;
  panel: OwnPanel | null;
  onPanel: (panel: OwnPanel | null) => void;
  // luft only
  focus: { id: string } | null;
  onOpenFriend: (profileId: string) => void;
  onProfile: () => void;
}) {
  const { me } = snapshot;
  const draft = useProfileDraft(me);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(panel);
  const [visited, setVisited] = useState(false);
  if (panel && panel !== last) setLast(panel);
  if (panel === "edit" && !visited) setVisited(true);
  const keep = busy || (visited && draft.changed);
  const shown = useThrottled(panel === "edit" ? draft.preview : me, 40);
  const look = profileLook(shown);

  return <section className="me-bar" data-role={mainRole(shown.roles)} data-accent={look.accent} data-open={panel ?? undefined}
    style={accentColor(look.color)} aria-labelledby="me-bar-name">
    <OwnHead snapshot={snapshot} shown={shown} offline={offline} panel={panel} unsaved={draft.changed} onPanel={onPanel} onProfile={onProfile} />
    <Fold open={panel !== null} id="me-panel" keep={keep}>
      {(last === "edit" || keep) && <div className="me-panel" hidden={last !== "edit"}>
        <ProfileStudio me={me} draft={draft} progress={snapshot.achievementProgress} nameChangeAt={snapshot.nameChangeAtMs ?? null} controls={controls} offline={offline} onBusy={setBusy} />
      </div>}
      {last !== "edit" && <div className="me-panel" data-panel={last ?? undefined} key={last}>
        {last === "medals" && <Medals snapshot={snapshot} />}
        {last === "visibility" && <Visibility snapshot={snapshot} controls={controls} disabled={offline} />}
        {last === "devices" && <div className="device-tiles">
          <DevicesPanel profileId={me.id} offline={offline} />
          <RecoveryCodePanel profileId={me.id} offline={offline} />
        </div>}
        {last === "luft" && <FriendsOwnerPanel snapshot={snapshot} controls={controls} disabled={offline} focus={focus} onOpen={onOpenFriend} />}
      </div>}
    </Fold>
  </section>;
}
