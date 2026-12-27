import type { SocialSnapshot } from "../friends/friendsTypes";
import { useNotices, type NoticeEntry } from "./noticeStore";

const key = (profileId: string) => `luftify.notices.${profileId}`;
const KEEP_MS = 14 * 86_400_000;

interface Saved { readAtMs: number; history: NoticeEntry[] }
let owner: string | null = null;

function read(profileId: string): Saved | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(key(profileId)) ?? "null") as Saved | null;
    return saved && Array.isArray(saved.history) ? saved : null;
  } catch { return null; }
}

// nachrichtentexte und eingebettete bilder bleiben nicht auf der platte
const slim = (entry: NoticeEntry): NoticeEntry => ({
  ...entry, ...(entry.kind === "chat" ? { text: undefined } : {}),
  ...(entry.person?.avatarUri?.startsWith("data:") ? { person: { ...entry.person, avatarUri: null } } : {}),
});

useNotices.subscribe((state, before) => {
  if (!owner || (state.history === before.history && state.readAtMs === before.readAtMs)) return;
  try { window.localStorage.setItem(key(owner), JSON.stringify({ readAtMs: state.readAtMs, history: state.history.map(slim) } satisfies Saved)); } catch { /* dann eben nur bis zum neustart */ }
});

export function claimNotices(profileId: string, now = Date.now()) {
  if (owner === profileId) return;
  const switched = owner !== null;
  const mine = read(profileId);
  const state = useNotices.getState();
  const current = switched ? [] : state.history;
  const old = (mine?.history ?? []).filter((entry) => entry.atMs > now - KEEP_MS && !current.some((one) => one.id === entry.id));
  owner = profileId;
  useNotices.setState({ notices: switched ? [] : state.notices, history: [...current, ...old], readAtMs: Math.max(switched ? 0 : state.readAtMs, mine?.readAtMs ?? 0) });
}

// woanders schon beantwortet
export function settleNotices(snapshot: SocialSnapshot) {
  const open = new Set([
    ...snapshot.incomingRequests.map((request) => `request-${request.id}`),
    ...snapshot.invitations.map((invitation) => `invite-${invitation.id}`),
    ...(snapshot.playlistShares ?? []).map((share) => `playlist-${share.id}`),
  ]);
  const { history, retire } = useNotices.getState();
  for (const entry of history) if (entry.action && /^(request|invite|playlist)-/.test(entry.id) && !open.has(entry.id)) retire(entry.id);
}
