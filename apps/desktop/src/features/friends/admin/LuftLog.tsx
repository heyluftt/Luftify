import { Award, DatabaseBackup, DoorOpen, Eraser, Hash, Megaphone, ShieldBan, ShieldCheck, Tag, UserPen, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { appLanguage, t, type MessageKey } from "../../../i18n";
import { ROLES } from "../roles";
import type { BadgeDefinition } from "../friendsTypes";
import type { AdminLogEntry } from "./adminApi";

const SHOWN = 12;
const ICONS: Record<string, LucideIcon> = {
  suspend: ShieldBan, unsuspend: ShieldCheck, clearProfile: Eraser, resetName: UserPen, role: Award, badge: Tag,
  badgeSaved: Tag, badgeDeleted: Tag, code: Hash, signups: DoorOpen, announcement: Megaphone, backup: DatabaseBackup,
};
const dayName = new Intl.DateTimeFormat(appLanguage(), { weekday: "long", day: "numeric", month: "long" });
const clock = new Intl.DateTimeFormat(appLanguage(), { hour: "2-digit", minute: "2-digit" });

export function LuftLog({ log, badges }: { log: AdminLogEntry[]; badges: BadgeDefinition[] }) {
  const [all, setAll] = useState(false);
  if (!log.length) return <p className="friends-muted">{t("luftAdmin.logEmpty")}</p>;
  const days = new Map<string, AdminLogEntry[]>();
  for (const entry of all ? log : log.slice(0, SHOWN)) {
    const day = dayName.format(entry.atMs);
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  return <div className="luft-log">
    {[...days].map(([day, entries]) => <section key={day}>
      <h4>{day}</h4>
      <ol>{entries.map((entry, index) => {
        const Icon = ICONS[entry.action] ?? Tag;
        const detail = logDetail(entry, badges);
        return <li key={`${entry.atMs}-${index}`} data-action={entry.action}>
          <Icon size={15} aria-hidden="true" />
          <span><strong>{entry.action in ICONS ? t(`luftAdmin.log.${entry.action}` as MessageKey) : entry.action}</strong>{entry.target && <em>{entry.target}</em>}{detail && <small>{detail}</small>}</span>
          <time dateTime={new Date(entry.atMs).toISOString()}>{clock.format(entry.atMs)}</time>
        </li>;
      })}</ol>
    </section>)}
    {!all && log.length > SHOWN && <button type="button" className="text-button" onClick={() => setAll(true)}>{t("luftAdmin.logAll", { n: log.length })}</button>}
  </div>;
}

function logDetail({ action, detail }: AdminLogEntry, badges: BadgeDefinition[]): string | null {
  if (action === "announcement" && !detail) return t("luftAdmin.log.removed");
  if (!detail) return null;
  if (action === "signups") return t(detail === "open" ? "luftAdmin.signupsOpen" : "luftAdmin.signupsClosed");
  const [sign, key] = detail.split(" ");
  if (action === "role") return `${sign} ${key && key in ROLES ? t(ROLES[key as keyof typeof ROLES].label) : key}`;
  if (action === "badge") return `${sign} ${badges.find((badge) => badge.id === key)?.label ?? t("luftAdmin.log.badgeGone")}`;
  return action === "badgeDeleted" ? null : detail;
}
