import { create } from "zustand";
import type { ChatMessage, ChatQuote } from "./chatApi";

export interface OutgoingMessage { clientId: string; body: string; at: number; state: "sending" | "failed"; replyTo?: ChatQuote }
export interface ComposeTarget { mode: "reply" | "edit"; message: ChatMessage }
interface ChatDraftState {
  drafts: Record<string, string>;
  outgoing: Record<string, OutgoingMessage[]>;
  targets: Record<string, ComposeTarget>;
  draft: (key: string, body: string) => void;
  target: (key: string, target: ComposeTarget | null) => void;
  add: (key: string, message: OutgoingMessage) => void;
  status: (key: string, id: string, state: OutgoingMessage["state"]) => void;
  remove: (key: string, ids: string[]) => void;
  clear: () => void;
}

const SAVED = "luft.chat.drafts";
const MAX_SAVED = 40;

function saved(): Record<string, string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SAVED) ?? "{}");
    if (!value || typeof value !== "object") return {};
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch { return {}; }
}

function save(drafts: Record<string, string>) {
  try { localStorage.setItem(SAVED, JSON.stringify(Object.fromEntries(Object.entries(drafts).slice(-MAX_SAVED)))); } catch { /* voll oder gesperrt */ }
}

/** Entwürfe bleiben auf dem PC, der Rest nur solange die App läuft */
export const useChatDrafts = create<ChatDraftState>((set) => ({
  drafts: saved(), outgoing: {}, targets: {},
  draft: (key, body) => set((state) => {
    const { [key]: _old, ...rest } = state.drafts;
    const drafts = body ? { ...rest, [key]: body.slice(0, 4000) } : rest;
    save(drafts);
    return { drafts };
  }),
  target: (key, target) => set((state) => {
    const { [key]: _old, ...rest } = state.targets;
    return { targets: target ? { ...rest, [key]: target } : rest };
  }),
  add: (key, message) => set((state) => ({ outgoing: { ...state.outgoing, [key]: [...(state.outgoing[key] ?? []), message] } })),
  status: (key, id, status) => set((state) => ({ outgoing: { ...state.outgoing, [key]: (state.outgoing[key] ?? []).map((message) => message.clientId === id ? { ...message, state: status } : message) } })),
  remove: (key, ids) => set((state) => ({ outgoing: { ...state.outgoing, [key]: (state.outgoing[key] ?? []).filter((message) => !ids.includes(message.clientId)) } })),
  clear: () => set({ outgoing: {}, targets: {} }),
}));
