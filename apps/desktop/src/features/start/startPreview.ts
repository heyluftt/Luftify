import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";

import { desktopApi } from "../../services/desktopApi";

export const useStartPreview = create<{ name: string | undefined }>(() => ({ name: undefined }));

export function useGreetingName(): string {
  const typed = useStartPreview((state) => state.name);
  const settings = useQuery({ queryKey: ["settings"], queryFn: desktopApi.settings, staleTime: 30_000 });
  return (typed ?? settings.data?.listenTogether?.displayName ?? "").trim();
}
