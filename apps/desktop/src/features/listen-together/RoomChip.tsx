import { Headphones } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { t } from "../../i18n";
import { useListenRoomState } from "./guestLock";

export function RoomChip() {
  const people = useListenRoomState((state) => state.status?.roomId ? state.status.participants.filter((person) => person.connected).length : 0);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!people || pathname === "/listen") return null;
  return <button type="button" className="listen-along-chip room-chip" title={t("listen.chipOpen")} onClick={() => navigate("/listen")}>
    <Headphones size={11} aria-hidden="true" /><span>{t("listen.chip", { n: people })}</span>
  </button>;
}
