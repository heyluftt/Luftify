import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import { useFriends } from "../friends/useFriends";

// same word in rust
const UNNAMED = "Hörer";

export function LobbyName() {
  const inactive = useFriends().data?.connection === "inactive";
  const settings = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings, enabled: inactive });
  if (!inactive || !settings.data) return null;
  const [before, after] = t("listen.youAre").split("{name}");
  return <p className="listen-lobby-name">
    <span>{before}<strong>{settings.data.listenTogether?.displayName || UNNAMED}</strong>{after}</span>
    <Link className="text-button" to="/friends">{t("listen.createProfile")}</Link>
  </p>;
}
