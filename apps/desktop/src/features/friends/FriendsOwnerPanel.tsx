import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Wind } from "lucide-react";
import { useState, type ReactNode } from "react";
import { t } from "../../i18n";
import { ProblemReportsInbox } from "../problem-report/ProblemReportsInbox";
import type { FriendsControls, SocialSnapshot } from "./friendsTypes";
import { ADMIN_QUERY_KEY, useAdminOverview } from "./admin/adminApi";
import { LuftCodeForm } from "./admin/LuftCodeForm";
import { LuftLog } from "./admin/LuftLog";
import { LuftNeeds } from "./admin/LuftNeeds";
import { LuftPulse } from "./admin/LuftPulse";
import { LuftServer } from "./admin/LuftServer";
import { LuftStats } from "./admin/LuftStats";
import { LuftSwitches } from "./admin/LuftSwitches";
import { LuftUsers } from "./admin/LuftUsers";
import { LuftVersions } from "./admin/LuftVersions";
import { Fold } from "./Fold";
import { FriendsBadgeEditor } from "./FriendsBadgeEditor";
import { RoleAvatar, RoleBadges } from "./RoleBadge";
import { managesRoles } from "./roles";

/** devs only get numbers and team */
export function FriendsOwnerPanel({ snapshot, controls: page, disabled, focus, onOpen }: {
  snapshot: SocialSnapshot;
  controls: FriendsControls;
  disabled: boolean;
  /** A person whose badges Luft asked to manage from their profile. */
  focus: { id: string } | null;
  onOpen: (profileId: string) => void;
}) {
  const luft = managesRoles(snapshot.me);
  const client = useQueryClient();
  const [version, setVersion] = useState<string | null>(null);
  const server = snapshot.server;
  const admin = useAdminOverview(luft && !disabled);
  if (!luft && !server) return null;
  const controls: FriendsControls = {
    pending: page.pending,
    send: (operation, done) => page.send(operation, (status) => { done?.(status); void client.invalidateQueries({ queryKey: ADMIN_QUERY_KEY }); }),
  };
  const friendIds = new Set(snapshot.friends.map((friend) => friend.profile.id));

  if (!luft) {
    return <section className="friends-panel friends-owner" data-role="dev" aria-labelledby="friends-owner-title">
      <div className="friends-section-heading"><div><h2 id="friends-owner-title">{t("roles.devTitle")}</h2><p>{t("roles.devHint2")}</p></div><Wind size={21} aria-hidden="true" /></div>
      {server && <LuftStats server={server} />}
      {!!server?.team.length && <div className="friends-owner-team">
        <h3>{t("roles.team")}</h3>
        <ul>{server.team.map((person) => {
          const content = <>
            <RoleAvatar name={person.displayName} uri={person.avatarUri} roles={person.roles} size="sm" />
            <span className="friends-person-copy"><strong>{person.displayName}</strong><RoleBadges roles={person.roles} badges={person.badges} /></span>
          </>;
          return <li key={person.id}>{friendIds.has(person.id)
            ? <button type="button" onClick={() => onOpen(person.id)} aria-label={t("friendProfile.open", { name: person.displayName })}>{content}</button>
            : <div>{content}</div>}</li>;
        })}</ul>
      </div>}
    </section>;
  }

  const data = admin.data;
  const settings = data?.server?.settings;
  return <section className="friends-panel friends-owner luft-panel" data-role="luft" aria-label={t("roles.ownerTitle")}>
    {admin.isError && <p className="friends-muted" role="status">{t("luftAdmin.unavailable")}</p>}
    {data && <>
      <LuftNeeds admin={data} />
      <LuftPulse admin={data} />
      <div className="luft-columns">
        <div className="luft-main">
          {!!data.server?.reports && <ProblemReportsInbox count={data.server.reports} disabled={disabled} friendIds={friendIds} />}
          <LuftUsers users={data.users} version={version} onVersion={setVersion} snapshot={snapshot} controls={controls} disabled={disabled} focus={focus} onOpen={onOpen} />
        </div>
        <aside className="luft-side">
          {settings && <LuftSwitches settings={settings} controls={controls} disabled={disabled} />}
          <LuftVersions users={data.users} picked={version} onPick={setVersion} />
          <LuftServer admin={data} disabled={disabled} />
        </aside>
      </div>
    </>}
    <div className="luft-more">
      <More title={t("badges.title")} count={snapshot.badges?.length}><FriendsBadgeEditor badges={snapshot.badges ?? []} controls={controls} disabled={disabled} /></More>
      {data?.log && <More title={t("luftAdmin.part.log")}><LuftLog log={data.log} badges={snapshot.badges ?? []} /></More>}
      <More title={t("roles.codeLabel")}><LuftCodeForm controls={controls} disabled={disabled} /></More>
    </div>
  </section>;
}

function More({ title, count, children }: { title: string; count?: number | undefined; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <div className="luft-fold" data-open={open || undefined}>
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{title}{count ? <small>{count}</small> : null}<ChevronDown size={16} aria-hidden="true" /></button>
    <Fold open={open}>{children}</Fold>
  </div>;
}
