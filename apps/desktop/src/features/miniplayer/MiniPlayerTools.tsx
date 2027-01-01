import { Maximize2, Settings2, X } from "lucide-react";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";

export function MiniPlayerTools({ tuning, onTune, onHide }: { tuning: boolean; onTune: () => void; onHide: () => void }) {
  const tuneLabel = t(tuning ? "miniplayer.closeSettings" : "miniplayer.openSettings");
  return (
    <div className="mini-tools">
      <button type="button" className={tuning ? "active" : ""} aria-expanded={tuning} aria-label={tuneLabel} title={tuneLabel} onClick={onTune}><Settings2 size={13} /></button>
      <button type="button" aria-label={t("miniplayerUi.openMain")} title={t("miniplayerUi.openMain")} onClick={() => void desktopApi.showMainWindow()}><Maximize2 size={12} /></button>
      <button type="button" aria-label={t("miniplayer.hide")} title={t("miniplayer.hide")} onClick={onHide}><X size={14} /></button>
    </div>
  );
}
