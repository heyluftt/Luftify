import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Smartphone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../../../i18n";
import { friendsApi } from "../friendsApi";
import type { DeviceLink } from "../friendsTypes";
import { friendsSince, playedAgo } from "../profile/friendsTime";
import { friendsErrorText } from "../useFriends";

const DEVICES_KEY = ["friends-devices"] as const;

export function DevicesPanel({ profileId, offline }: { profileId: string; offline: boolean }) {
  const client = useQueryClient();
  const [link, setLink] = useState<DeviceLink | null>(null);
  const left = useCountdown(link?.expiresAtMs);
  const devices = useQuery({ queryKey: [...DEVICES_KEY, profileId], queryFn: friendsApi.devices, enabled: !offline, retry: false,
    // While a code waits, the new phone shows up without reloading.
    refetchInterval: link && left > 0 ? 4_000 : false });
  const create = useMutation({ mutationFn: friendsApi.linkCode, onSuccess: setLink });
  const remove = useMutation({ mutationFn: friendsApi.removeDevice, onSuccess: (list) => client.setQueryData([...DEVICES_KEY, profileId], list) });
  // A new device in the list means the code was used.
  const count = devices.data?.length ?? 0;
  const [seen, setSeen] = useState(count);
  useEffect(() => { if (count > seen && link) setLink(null); setSeen(count); }, [count]);
  useEffect(() => { setLink(null); }, [profileId]);
  const error = [create, remove].find((mutation) => mutation.isError)?.error;

  return <section className="device-tile" aria-labelledby="devices-title">
    <div className="device-tile-head">
      <div><strong id="devices-title">{t("devices.title")}</strong><small>{t(link && left <= 0 ? "devices.expired" : "devices.hint")}</small></div>
      {!(link && left > 0) && <button type="button" className="secondary-button" disabled={offline || create.isPending} onClick={() => create.mutate()}>{t("devices.link")}</button>}
    </div>
    {link && left > 0 && <div className="devices-link">
      <output className="recovery-code devices-code" aria-label={t("devices.code")}>{link.code}</output>
      <p>{t("devices.steps")}</p>
      <small>{t("devices.expires", { time: formatLeft(left) })}</small>
    </div>}
    {count > 0 && <ul className="devices-list" aria-label={t("devices.list")}>{devices.data?.map((device) => <li key={device.id}>
      <Smartphone size={16} aria-hidden="true" />
      <span><b>{device.label}</b><small>{device.lastSeenMs ? t("devices.seen", { ago: playedAgo(device.lastSeenMs) }) : t("devices.added", { date: friendsSince(device.createdAtMs) })}</small></span>
      <button type="button" className="icon-button" disabled={offline || remove.isPending} onClick={() => remove.mutate(device.id)}
        title={t("devices.removeLabel", { name: device.label })} aria-label={t("devices.removeLabel", { name: device.label })}><X size={15} aria-hidden="true" /></button>
    </li>)}</ul>}
    {error && <p className="recovery-error" role="alert">{friendsErrorText(error)}</p>}
  </section>;
}

/** Milliseconds until `until`, ticking each second. */
function useCountdown(until: number | undefined) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!until) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [until]);
  return until ? Math.max(0, until - now) : 0;
}

const formatLeft = (ms: number) => {
  const seconds = Math.ceil(ms / 1_000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
