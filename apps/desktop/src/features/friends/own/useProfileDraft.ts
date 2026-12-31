import { useLayoutEffect, useMemo } from "react";
import { DEFAULT_STYLE } from "../appearance";
import type { SocialProfile } from "../friendsTypes";
import { followServer, useDraftStore } from "./draftStore";
import { isChanged, profileFrom, rebase } from "./profileDraft";

export function useProfileDraft(me: SocialProfile) {
  const held = useDraftStore((state) => state.draft);
  // while saving, held is newer than me for a moment
  const draft = useMemo(() => held?.owner === me.id ? held : rebase(null, me), [held, me]);
  useLayoutEffect(() => followServer(me), [me]);
  return useMemo(() => ({
    ...draft.fields, ownBanner: draft.ownBanner, error: draft.error, changed: isChanged(draft),
    current: draft.fields.style ?? DEFAULT_STYLE, preview: profileFrom(draft, me),
  }), [draft, me]);
}

export type StudioDraft = ReturnType<typeof useProfileDraft>;
