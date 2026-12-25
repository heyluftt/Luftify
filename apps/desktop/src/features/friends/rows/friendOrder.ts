import { create } from "zustand";

const KEY = "luftify.friends.order";

interface FriendOrder { pinned: string[]; order: string[] }

const ids = (value: unknown) => Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];

function stored(): FriendOrder {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<FriendOrder> | null;
    return { pinned: ids(value?.pinned), order: ids(value?.order) };
  } catch { return { pinned: [], order: [] }; }
}

export const useFriendOrder = create<FriendOrder>(() => stored());

function keep(change: Partial<FriendOrder>) {
  const next = { ...useFriendOrder.getState(), ...change };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
  useFriendOrder.setState(next);
}

export function togglePin(id: string) {
  const { pinned } = useFriendOrder.getState();
  keep({ pinned: pinned.includes(id) ? pinned.filter((other) => other !== id) : [...pinned, id] });
}

export const setPinned = (pinned: string[]) => keep({ pinned });
export const setOrder = (order: string[]) => keep({ order });
