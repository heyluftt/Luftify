import { Archive, Check, DoorClosed, HardDrive, MessageSquareWarning, type LucideIcon } from "lucide-react";
import { t, type MessageKey } from "../../../i18n";
import { motionLevel } from "../../motion/motionLevel";
import type { AdminOverview } from "./adminApi";
import { needs, type Need } from "./adminDays";

const ICONS: Record<Need, LucideIcon> = { reports: MessageSquareWarning, backup: Archive, signups: DoorClosed, storage: HardDrive };
const PLACES: Record<Need, string> = { reports: "luft-reports", backup: "luft-server", signups: "luft-switches", storage: "luft-server" };

const goTo = (id: string) => {
  const place = document.getElementById(id);
  place?.scrollIntoView({ block: "center", behavior: motionLevel() === "full" ? "smooth" : "auto" });
  place?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });
};

export function LuftNeeds({ admin }: { admin: AdminOverview }) {
  const open = needs(admin, Date.now());
  if (!admin.server?.startedAtMs) return <p className="luft-needs">{t("luftAdmin.serverOld")}</p>;
  if (!open.length) return <p className="luft-needs" data-calm><Check size={16} aria-hidden="true" />{t("luftAdmin.needs.none")}</p>;
  return <div className="luft-needs">{open.map((need) => {
    const Icon = ICONS[need];
    const n = admin.server?.reports ?? 0;
    return <button key={need} type="button" onClick={() => goTo(PLACES[need])}>
      <Icon size={16} aria-hidden="true" />{t((need === "reports" && n === 1 ? "luftAdmin.needs.report" : `luftAdmin.needs.${need}`) as MessageKey, { n })}
    </button>;
  })}</div>;
}
