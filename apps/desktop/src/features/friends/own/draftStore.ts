import { create } from "zustand";
import { DEFAULT_STYLE } from "../appearance";
import type { ProfileStyle, SocialProfile } from "../friendsTypes";
import { rebase, type DraftFields, type ProfileDraft } from "./profileDraft";

interface DraftState {
  draft: ProfileDraft | null;
  saving: boolean;
  // stops running uploads
  discards: number;
}

export const useDraftStore = create<DraftState>(() => ({ draft: null, saving: false, discards: 0 }));

const update = (change: (draft: ProfileDraft) => ProfileDraft) =>
  useDraftStore.setState((state) => state.draft && !state.saving ? { draft: change(state.draft) } : state);

export const followServer = (me: SocialProfile) => useDraftStore.setState((state) => {
  const draft = rebase(state.draft, me);
  return draft === state.draft ? state : { draft };
});

export const editDraft = (change: Partial<DraftFields>) => update(({ error: _old, ...draft }) => ({ ...draft, fields: { ...draft.fields, ...change } }));

// clearing something never creates a look
export const patchStyle = (change: Partial<ProfileStyle>) => update(({ error: _old, ...draft }) => {
  const { style } = draft.fields;
  if (!style && Object.values(change).every((value) => !value)) return draft;
  return { ...draft, fields: { ...draft.fields, style: { ...(style ?? DEFAULT_STYLE), ...change } } };
});

// the uploaded banner stays at hand while trying presets
export const keepBanner = (ownBanner: string) => update((draft) => ({ ...draft, ownBanner }));

export const discardDraft = () => useDraftStore.setState((state) => state.draft && !state.saving ? {
  draft: { owner: state.draft.owner, base: state.draft.base, fields: state.draft.base, ownBanner: state.draft.base.style?.bannerMedia ?? null },
  discards: state.discards + 1,
} : state);
