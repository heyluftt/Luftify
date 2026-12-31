import { create } from "zustand";

// count: same profile again while the old one still fades
export const useViewedProfile = create<{ id: string | null; count: number }>(() => ({ id: null, count: 0 }));
export const viewProfile = (id: string | null) => useViewedProfile.setState(({ count }) => ({ id, count: count + 1 }));
