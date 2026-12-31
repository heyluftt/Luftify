import { useState } from "react";
import { t } from "../../../i18n";
import { familyStates, nearestFamily } from "../achievements/familyState";
import { PinCase } from "../achievements/PinCase";
import { PinDetail } from "../achievements/PinDetail";
import type { SocialSnapshot } from "../friendsTypes";
import { ListeningNumbers } from "../profile/ListeningNumbers";

export function Medals({ snapshot }: { snapshot: SocialSnapshot }) {
  const families = familyStates(snapshot.me.achievements, snapshot.achievementProgress);
  const [selected, setSelected] = useState(() => nearestFamily(families));
  return <section className="medals" aria-label={t("achievements.title")}>
    {snapshot.stats && <ListeningNumbers stats={snapshot.stats} />}
    <div className="medals-room">
      <PinCase families={families} selected={selected} onSelect={setSelected} />
      <PinDetail family={families.find((family) => family.key === selected)!} me={snapshot.me} />
    </div>
  </section>;
}
