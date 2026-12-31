import type { QueryClient } from "@tanstack/react-query";
import type { FriendsStatus } from "../friendsTypes";
import { FRIENDS_QUERY_KEY, runFriendsOperation } from "../useFriends";
import { followServer, useDraftStore } from "./draftStore";
import { SAVE_STEPS, keptStyle, type DraftFields } from "./profileDraft";

const current = (owner: string) => {
  const { draft } = useDraftStore.getState();
  return draft?.owner === owner ? draft : null;
};

function settle(owner: string, keys: readonly (keyof DraftFields)[]) {
  const draft = current(owner);
  if (!draft || !keys.length) return;
  useDraftStore.setState({ draft: { ...draft, fields: { ...draft.fields, ...Object.fromEntries(keys.map((key) => [key, draft.base[key]])) } } });
}

export async function saveDraft(client: QueryClient): Promise<boolean> {
  const { draft, saving } = useDraftStore.getState();
  if (!draft || saving) return false;
  const { owner } = draft;
  const { error: _old, ...clean } = draft;
  useDraftStore.setState({ draft: clean, saving: true });
  try {
    for (const { fields, action } of SAVE_STEPS) {
      const me = client.getQueryData<FriendsStatus>(FRIENDS_QUERY_KEY)?.snapshot?.me;
      if (me) followServer(me);
      const now = current(owner);
      if (!now) return false;
      const next = action(now);
      if (!next) continue;
      const saved = (await runFriendsOperation(client, { type: "action", action: next })).snapshot?.me;
      if (saved?.id !== owner) return false;
      followServer(saved);
      if (next.type === "setStyle" && !keptStyle(saved, next.style)) throw "friends.error.serverUpdateRequired";
      settle(owner, fields);
    }
    return true;
  } catch (error) {
    const failed = current(owner);
    if (failed) useDraftStore.setState({ draft: { ...failed, error } });
    return false;
  } finally {
    useDraftStore.setState({ saving: false });
  }
}
