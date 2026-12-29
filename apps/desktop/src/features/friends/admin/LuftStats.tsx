import { t, type MessageKey } from "../../../i18n";
import type { ServerOverview } from "../friendsTypes";

/** The numbers developers see. */
export function LuftStats({ server }: { server: ServerOverview }) {
  const stats: { label: MessageKey; value: number }[] = [
    { label: "roles.stats.profiles", value: server.profiles },
    { label: "roles.stats.online", value: server.online },
    { label: "roles.stats.listening", value: server.listening },
    { label: "roles.stats.rooms", value: server.rooms },
  ];
  return <dl className="friends-owner-stats">{stats.map((stat) => <div key={stat.label}>
    <dt>{t(stat.label)}</dt><dd>{stat.value.toLocaleString()}</dd>
  </div>)}</dl>;
}
