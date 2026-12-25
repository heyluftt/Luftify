import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "../../i18n";
import { desktopApi } from "../../services/desktopApi";
import { normalizeFriendCode } from "../friends/friendCode";
import { friendsApi } from "../friends/friendsApi";
import { RestoreForm } from "../friends/recovery/RestoreForm";
import { FRIENDS_QUERY_KEY, friendsErrorText, useFriends } from "../friends/useFriends";

export function StartFriends({ onDone }: { onDone: () => void }) {
  const client = useQueryClient();
  const friends = useFriends();
  const settings = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings });
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [created, setCreated] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const saved = settings.data?.listenTogether;
  const savedName = saved?.displayName ?? "";
  useEffect(() => { if (savedName) setName((current) => current || savedName); }, [savedName]);
  const taken = friends.data !== undefined && friends.data.connection !== "inactive";
  useEffect(() => { if (taken && !created) onDone(); }, [taken, created, onDone]);

  const finish = useMutation({
    mutationFn: async () => {
      if (!created) {
        const status = await friendsApi.run({ type: "activate", profile: { displayName: name.trim(), avatarUri: saved?.avatarUri ?? null } });
        // first, else the step closes itself
        setCreated(true);
        client.setQueryData(FRIENDS_QUERY_KEY, status);
        void client.invalidateQueries({ queryKey: ["settings"] });
      }
      const friendCode = normalizeFriendCode(code);
      if (friendCode) client.setQueryData(FRIENDS_QUERY_KEY, await friendsApi.run({ type: "action", action: { type: "request", friendCode } }));
    },
    onSuccess: onDone,
  });
  const restore = useMutation({
    mutationFn: async (recovery: string) => {
      const status = await friendsApi.run({ type: "restore", code: recovery });
      setCreated(true);
      client.setQueryData(FRIENDS_QUERY_KEY, status);
      void client.invalidateQueries({ queryKey: ["settings"] });
    },
    onSuccess: onDone,
  });

  if (restoring) {
    return <div className="start-friends">
      <h1 id="start-friends-title">{t("recovery.restore")}</h1>
      <RestoreForm pending={restore.isPending} onCancel={() => { setRestoring(false); restore.reset(); }} onRestore={(recovery) => restore.mutate(recovery)} />
      {restore.isError && <small className="start-error" role="alert">{friendsErrorText(restore.error)}</small>}
    </div>;
  }
  return <form className="start-friends" onSubmit={(event) => { event.preventDefault(); if (name.trim() && !finish.isPending) finish.mutate(); }}>
    <h1 id="start-friends-title">{t("firstRun.friendsTitle")}</h1>
    <p>{t("firstRun.friendsDescription")}</p>
    <label htmlFor="start-friends-name">{t("listen.profileName")}</label>
    <input id="start-friends-name" value={name} maxLength={32} autoComplete="nickname" required autoFocus
      disabled={finish.isPending || created} onChange={(event) => setName(event.currentTarget.value)} />
    <label htmlFor="start-friends-code">{t("firstRun.friendCode")}</label>
    <input id="start-friends-code" className="friends-mono" value={code} maxLength={24} autoComplete="off" spellCheck={false}
      placeholder="LF-…" disabled={finish.isPending} onChange={(event) => setCode(event.currentTarget.value.toUpperCase())} />
    {finish.isError && <small className="start-error" role="alert">
      {errorCode(finish.error) === "friends.error.notFound" ? t("firstRun.codeNotFound") : friendsErrorText(finish.error)}
    </small>}
    {!created && <button type="button" className="text-button start-friends-restore" disabled={finish.isPending} onClick={() => setRestoring(true)}>
      {t("recovery.haveProfile")}
    </button>}
    <div className="start-friends-actions">
      <button type="button" className="text-button" disabled={finish.isPending} onClick={onDone}>{t("firstRun.later")}</button>
      <button type="submit" className="primary-button" disabled={finish.isPending || !name.trim()}>
        {finish.isPending ? <LoaderCircle className="is-spinning" size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
        {t("firstRun.done")}
      </button>
    </div>
  </form>;
}

function errorCode(error: unknown): string {
  if (typeof error === "string") return error;
  return error && typeof error === "object" && "message" in error && typeof error.message === "string" ? error.message : "";
}
