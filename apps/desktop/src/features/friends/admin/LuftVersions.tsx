import { t } from "../../../i18n";
import { compareVersions, type AdminUser } from "./adminApi";

const SHOWN = 4;

export function LuftVersions({ users, picked, onPick }: { users: AdminUser[]; picked: string | null; onPick: (version: string | null) => void }) {
  const counts = new Map<string, number>();
  for (const user of users) if (user.appVersion) counts.set(user.appVersion, (counts.get(user.appVersion) ?? 0) + 1);
  const sorted = [...counts].sort(([a], [b]) => compareVersions(b, a));
  const total = sorted.reduce((sum, [, count]) => sum + count, 0);
  if (!total) return null;
  const older = sorted.slice(SHOWN).reduce((sum, [, count]) => sum + count, 0);
  return <section className="luft-card" aria-labelledby="luft-versions-title">
    <h3 id="luft-versions-title">{t("luftAdmin.versions")}</h3>
    <ul className="luft-versions">
      {sorted.slice(0, SHOWN).map(([version, count], index) => <li key={version}>
        <button type="button" aria-pressed={picked === version} data-newest={index === 0 || undefined} onClick={() => onPick(picked === version ? null : version)}>
          <span>{version}</span><i className="luft-meter"><b style={{ width: `${count / total * 100}%` }} /></i><strong>{count}</strong>
        </button>
      </li>)}
    </ul>
    {older > 0 && <small>{t("luftAdmin.versionsOlder", { n: older })}</small>}
  </section>;
}
