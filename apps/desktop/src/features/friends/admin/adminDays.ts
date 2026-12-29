import type { AdminDay, AdminOverview, AdminUser } from "./adminApi";

export const DAY_MS = 86_400_000;
export const SHOWN_DAYS = 30;

export type DayBar = AdminDay & { atMs: number; known: boolean };

/** The last 30 days (UTC, like the server) without gaps, today last. */
export function dayBars(days: AdminDay[] | undefined, now: number): DayBar[] {
  const byDay = new Map(days?.map((day) => [day.day, day]));
  return Array.from({ length: SHOWN_DAYS }, (_, index) => {
    const atMs = now - (SHOWN_DAYS - 1 - index) * DAY_MS;
    const day = new Date(atMs).toISOString().slice(0, 10);
    const found = byDay.get(day);
    return { ...(found ?? { day, profiles: 0, active: 0, peakOnline: 0, listenMs: 0 }), atMs, known: Boolean(found) };
  });
}

const since = (users: AdminUser[], from: number) => users.filter((user) => user.online || (user.lastSeenMs ?? 0) >= from).length;

export function reach(admin: AdminOverview, now: number) {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  return {
    online: admin.users.filter((user) => user.online).length,
    listening: admin.users.filter((user) => user.listening).length,
    today: since(admin.users, midnight),
    week: since(admin.users, now - 7 * DAY_MS),
    profiles: admin.users.length,
    joined: admin.users.filter((user) => (user.createdAtMs ?? 0) >= now - 7 * DAY_MS).length,
  };
}

export type Need = "reports" | "backup" | "signups" | "storage";

/** What waits for Luft; empty means all is well. */
export function needs(admin: AdminOverview, now: number): Need[] {
  const { server } = admin;
  if (!server?.startedAtMs) return [];
  const stale = server.backups !== undefined && (!server.lastBackupMs || now - server.lastBackupMs > 1.5 * DAY_MS);
  return ([
    server.reports > 0 && "reports",
    stale && "backup",
    !server.settings.signupsOpen && "signups",
    admin.mediaBytes > admin.mediaLimitBytes * .8 && "storage",
  ] as const).filter((need) => need !== false);
}
