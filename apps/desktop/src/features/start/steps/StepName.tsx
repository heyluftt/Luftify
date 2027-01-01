import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ImagePlus, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../../../i18n";
import { desktopApi } from "../../../services/desktopApi";
import { normalizeFriendCode } from "../../friends/friendCode";
import { friendsApi } from "../../friends/friendsApi";
import type { FriendsStatus } from "../../friends/friendsTypes";
import { RestoreForm } from "../../friends/recovery/RestoreForm";
import { FRIENDS_QUERY_KEY, friendsErrorText } from "../../friends/useFriends";
import { profileImage } from "../../settings/profileImage";
import { useStartPreview } from "../startPreview";
import { useNameCheck } from "./useNameCheck";

const codeOf = (error: unknown) => typeof error === "string" ? error
  : error && typeof error === "object" && "message" in error ? String(error.message) : "";

export function StepName({ onOwn, onDone }: { onOwn: (own: boolean) => void; onDone: () => void }) {
  const client = useQueryClient();
  const settings = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings });
  const spotify = useQuery({ queryKey: ["spotify-profile"], queryFn: desktopApi.spotifyProfile, staleTime: Infinity, retry: false });
  const saved = settings.data?.listenTogether;
  const [name, setName] = useState("");
  const [picture, setPicture] = useState<string | null>(null);
  const [pictureFailed, setPictureFailed] = useState(false);
  const [code, setCode] = useState<string>();
  const [created, setCreated] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const trimmed = name.trim();
  const check = useNameCheck(trimmed, created);

  useEffect(() => { if (saved?.displayName) setName((current) => current || (saved.displayName ?? "")); }, [saved?.displayName]);
  useEffect(() => { useStartPreview.setState({ name: trimmed || undefined }); }, [trimmed]);
  useEffect(() => () => useStartPreview.setState({ name: undefined }), []);

  const adopt = (status: FriendsStatus) => {
    client.setQueryData(FRIENDS_QUERY_KEY, status);
    void client.invalidateQueries({ queryKey: ["settings"] });
  };
  const create = useMutation({
    mutationFn: async () => {
      onOwn(true);
      if (!created) {
        adopt(await friendsApi.run({ type: "activate", profile: { displayName: trimmed, avatarUri: picture ?? saved?.avatarUri ?? null } }));
        setCreated(true);
      }
      const friendCode = normalizeFriendCode(code ?? "");
      if (friendCode) client.setQueryData(FRIENDS_QUERY_KEY, await friendsApi.run({ type: "action", action: { type: "request", friendCode } }));
    },
    onSuccess: onDone,
    onError: (error) => { if (codeOf(error) === "friends.error.nameTaken") check.markTaken(); },
  });
  // disabled or gone meanwhile
  useEffect(() => { form.current?.querySelector<HTMLInputElement>("input:not([type=file]):enabled")?.focus({ preventScroll: true }); }, [create.isError, restoring]);
  const restore = useMutation({
    mutationFn: async (recovery: string) => {
      onOwn(true);
      adopt(await friendsApi.run({ type: "restore", code: recovery }));
    },
    onSuccess: onDone,
  });

  if (restoring) {
    return <>
      <h1 id="start-title" tabIndex={-1}>{t("recovery.restore")}</h1>
      <RestoreForm pending={restore.isPending} onCancel={() => { setRestoring(false); restore.reset(); }} onRestore={(recovery) => restore.mutate(recovery)} />
      {restore.isError && <small className="start-error" role="alert">{friendsErrorText(restore.error)}</small>}
    </>;
  }

  const failed = codeOf(create.error);
  const suggestion = !trimmed ? spotify.data?.displayName?.trim().slice(0, 32) : undefined;
  const blocked = !trimmed || check.state === "taken" || check.state === "invalid";
  return <form ref={form} onSubmit={(event) => { event.preventDefault(); if (!blocked && !create.isPending) create.mutate(); }}>
    <h1 id="start-title" tabIndex={-1}>{t("start.name.title")}</h1>
    <div className="start-who">
      <button type="button" className="start-picture" aria-label={t("start.name.picture")} title={t("start.name.picture")}
        data-filled={Boolean(picture || trimmed) || undefined} disabled={create.isPending || created}
        style={picture ? { backgroundImage: `url(${picture})` } : undefined} onClick={() => file.current?.click()}>
        {!picture && trimmed && <b aria-hidden="true">{trimmed[0]!.toUpperCase()}</b>}
        <ImagePlus size={24} aria-hidden="true" />
      </button>
      <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => {
        const chosen = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (chosen) void profileImage(chosen).then((image) => { setPicture(image); setPictureFailed(false); }, () => setPictureFailed(true));
      }} />
      <label className="start-name" data-state={check.state}>
        <input data-first value={name} maxLength={32} autoComplete="nickname" spellCheck={false} placeholder={t("start.name.placeholder")}
          aria-label={t("start.name.placeholder")} aria-describedby="start-name-hint start-name-state" aria-invalid={check.state === "taken" || check.state === "invalid"}
          disabled={create.isPending || created} onChange={(event) => { setName(event.currentTarget.value); if (create.isError) create.reset(); }} />
        <span id="start-name-state" role="status" key={check.state}>
          {check.state === "free" && <><Check size={15} aria-hidden="true" />{t("start.name.free")}</>}
          {check.state === "taken" && t("start.name.taken")}
          {check.state === "invalid" && t("start.name.invalid")}
        </span>
      </label>
    </div>
    <p id="start-name-hint">{t("start.name.hint")}</p>
    {suggestion && <button type="button" className="start-link start-suggestion" onClick={() => { setName(suggestion); form.current?.querySelector<HTMLInputElement>("[data-first]")?.focus(); }}>{t("start.name.useSpotify", { name: suggestion })}</button>}
    {(create.isError && failed !== "friends.error.nameTaken") && <small className="start-error" role="alert">
      {failed === "friends.error.notFound" ? t("firstRun.codeNotFound")
        : failed === "friends.error.unreachable" || failed === "friends.error.unavailable" ? t("start.name.offline")
        : friendsErrorText(create.error)}
    </small>}
    {pictureFailed && <small className="start-error" role="alert">{t("start.name.pictureFailed")}</small>}
    <div className="start-actions">
      <button type="submit" className="start-main" disabled={blocked || create.isPending}>
        {create.isPending && <LoaderCircle className="is-spinning" size={17} aria-hidden="true" />}{t("start.next")}
      </button>
      <button type="button" className="start-quiet" disabled={create.isPending} onClick={onDone}>{t(created ? "start.name.withoutCode" : "start.later")}</button>
    </div>
    <div className="start-more">
      {code === undefined
        ? <button type="button" className="start-link" onClick={() => setCode("")}>{t("start.name.friendCode")}</button>
        : <input className="friends-mono" autoFocus value={code} maxLength={24} autoComplete="off" spellCheck={false} placeholder="LF-…"
            aria-label={t("firstRun.friendCode")} disabled={create.isPending} onChange={(event) => setCode(event.currentTarget.value.toUpperCase())} />}
      {!created && <button type="button" className="start-link" disabled={create.isPending} onClick={() => setRestoring(true)}>{t("recovery.haveProfile")}</button>}
    </div>
  </form>;
}
