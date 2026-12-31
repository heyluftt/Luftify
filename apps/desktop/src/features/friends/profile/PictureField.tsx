import { Camera, Trash2 } from "lucide-react";
import { useRef } from "react";
import { t } from "../../../i18n";
import { MediaCropper } from "../media/MediaCropper";
import { isStillImage, MEDIA_ACCEPT, SHAPES } from "../media/prepareMedia";
import { useMediaPick, type PickActivity } from "../media/useMediaPick";
import { RoleAvatar } from "../RoleBadge";

export interface Picture {
  /** The still picture, inline. */
  avatar: string | null;
  /** The moving one, a media id; its first frame is `avatar`. */
  motion: string | null;
}

/**
 * Profile picture: a still image stays inline as before; a GIF, animated
 * WebP or short video is uploaded, with its first frame as the still one.
 */
export function PictureField({ name, picture, roles, frame, accent, color, disabled, discards, onActivity, onChange }: {
  name: string;
  picture: Picture;
  roles: readonly string[] | undefined;
  frame: string | undefined;
  accent: string | undefined;
  color: string | undefined;
  disabled: boolean;
  discards: number;
  onActivity: (activity: PickActivity) => void;
  onChange: (picture: Picture) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { media, cropping, working, pick, use, cancel, unreadable } = useMediaPick({ discards, onActivity, onFile: async (media, file, crop) => {
    if (await isStillImage(file)) {
      const avatar = await media.still(file, crop);
      if (avatar) onChange({ avatar, motion: null });
      return;
    }
    const uploaded = await media.upload("avatar", file, crop);
    if (uploaded) onChange({ avatar: uploaded.poster ?? picture.avatar, motion: uploaded.id });
  } });

  return <fieldset>
    <legend>{t("appearance.picture")}</legend>
    <div className="own-profile-avatar">
      <RoleAvatar name={name} uri={picture.avatar} roles={roles} size="md" frame={frame} accent={accent} color={color}
        motion={picture.motion ?? undefined} animate />
      <input ref={input} type="file" hidden accept={MEDIA_ACCEPT} disabled={disabled || working}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void pick(file);
        }} />
      <button type="button" className="secondary-button" disabled={disabled || working || Boolean(cropping)} onClick={() => input.current?.click()}>
        <Camera size={15} aria-hidden="true" />
        {t(media.phase === "preparing" ? "profileLook.preparing" : media.phase === "uploading" ? "profileLook.uploading" : "listen.profileChoose")}
      </button>
      {working && <button type="button" className="text-button" onClick={cancel}>{t("friends.cancel")}</button>}
      {picture.avatar && <button type="button" className="icon-button" disabled={disabled || working}
        onClick={() => { media.reset(); onChange({ avatar: null, motion: null }); }}
        title={t("listen.profileRemove")} aria-label={t("listen.profileRemove")}><Trash2 size={16} aria-hidden="true" /></button>}
    </div>
    {cropping && <MediaCropper key={`${cropping.name}-${cropping.lastModified}`} file={cropping} aspect={1} round targetWidth={SHAPES.avatar.width}
      disabled={disabled} onCancel={cancel} onConfirm={(crop) => use(cropping, crop)} onError={unreadable} />}
    {media.error ? <small className="friends-inline-error" role="alert">{media.error}</small> : !cropping && <small>{t("profileLook.pictureHint")}</small>}
  </fieldset>;
}
