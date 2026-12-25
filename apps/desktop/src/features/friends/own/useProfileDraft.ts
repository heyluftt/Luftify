import { useState } from "react";
import { t } from "../../../i18n";
import type { SharedTrack } from "../../listen-together/listenTogetherTypes";
import { DEFAULT_STYLE } from "../appearance";
import type { FriendsControls, FriendsOperation, ProfileStyle, SocialProfile } from "../friendsTypes";

const OPTIONAL = ["frame", "effect", "nameEffect", "emoji", "color", "nameColor", "nameFrom", "avatarMedia", "bannerMedia", "shownBadges"] as const;

// field by field, server order varies
const sameStyle = (a: ProfileStyle | null | undefined, b: ProfileStyle | null | undefined) => {
  if (!a || !b) return !a && !b;
  return a.accent === b.accent && a.banner === b.banner && Boolean(a.nameGradient) === Boolean(b.nameGradient)
    && Boolean(a.showTrophies) === Boolean(b.showTrophies)
    && OPTIONAL.every((key) => JSON.stringify(a[key] || null) === JSON.stringify(b[key] || null));
};

// nothing chosen stays null
function tidy(style: ProfileStyle | null): ProfileStyle | null {
  if (!style) return null;
  const tidied: ProfileStyle = {
    accent: style.accent, banner: style.banner,
    ...(style.nameGradient ? { nameGradient: true } : {}), ...(style.showTrophies ? { showTrophies: true } : {}),
  };
  for (const key of OPTIONAL) {
    const value = style[key];
    if (value) Object.assign(tidied, { [key]: value });
  }
  if (!tidied.nameGradient) { delete tidied.nameColor; delete tidied.nameFrom; }
  return tidied;
}

export function useProfileDraft(me: SocialProfile, controls: FriendsControls, offline: boolean) {
  const [name, setName] = useState(me.displayName);
  const [avatar, setAvatar] = useState<string | null>(me.avatarUri ?? null);
  const [bio, setBio] = useState(me.bio ?? "");
  const [style, setStyle] = useState<ProfileStyle | null>(me.style ?? null);
  // the uploaded banner stays at hand while trying presets
  const [ownBanner, setOwnBanner] = useState<string | null>(me.style?.bannerMedia ?? null);
  const [favorite, setFavorite] = useState<SharedTrack | null>(me.favorite ?? null);
  const [uploading, setUploading] = useState(0);
  const [saveError, setSaveError] = useState<string>();

  const nextBio = bio.trim() || null;
  const nextStyle = tidy(style);
  const operations: FriendsOperation[] = [
    ...(name.trim() !== me.displayName || avatar !== (me.avatarUri ?? null)
      ? [{ type: "action", action: { type: "updateProfile", profile: { displayName: name.trim(), avatarUri: avatar } } } as const] : []),
    ...(nextBio !== (me.bio ?? null) ? [{ type: "action", action: { type: "setBio", bio: nextBio } } as const] : []),
    ...(!sameStyle(nextStyle, me.style) ? [{ type: "action", action: { type: "setStyle", style: nextStyle } } as const] : []),
    ...((favorite?.uri ?? null) !== (me.favorite?.uri ?? null) ? [{ type: "action", action: { type: "setFavorite", track: favorite } } as const] : []),
  ];
  const locked = controls.pending || offline;
  const busy = locked || uploading > 0;

  const save = (onDone: () => void) => {
    const run = (index: number) => {
      const operation = operations[index];
      if (!operation) return onDone();
      setSaveError(undefined);
      controls.send(operation, (status) => {
        // older servers drop unknown fields silently
        if (operation.type === "action" && operation.action.type === "setStyle" && !sameStyle(tidy(status.snapshot?.me.style ?? null), nextStyle)) {
          return setSaveError(t("friends.error.serverUpdateRequired"));
        }
        run(index + 1);
      });
    };
    if (!busy && name.trim()) run(0);
  };

  // Any look choice starts from the defaults; clearing something on a profile
  // without a look keeps it without one.
  const patch = (change: Partial<ProfileStyle>) => setStyle((previous) =>
    !previous && Object.values(change).every((value) => !value) ? previous : { ...(previous ?? DEFAULT_STYLE), ...change });

  const reset = () => {
    setName(me.displayName);
    setAvatar(me.avatarUri ?? null);
    setBio(me.bio ?? "");
    setStyle(me.style ?? null);
    setOwnBanner(me.style?.bannerMedia ?? null);
    setFavorite(me.favorite ?? null);
    setSaveError(undefined);
  };

  const preview: SocialProfile = { ...me, displayName: name.trim() || me.displayName, avatarUri: avatar, bio: nextBio, style: nextStyle, favorite };

  return {
    name, setName, avatar, setAvatar, bio, setBio, style, patch, ownBanner, setOwnBanner, favorite, setFavorite,
    current: style ?? DEFAULT_STYLE, look: nextStyle ?? undefined, preview,
    changed: operations.length > 0, busy, locked, saveError, save, reset,
    onBusy: (active: boolean) => setUploading((count) => Math.max(0, count + (active ? 1 : -1))),
  };
}
