import { useQueries } from "@tanstack/react-query";
import { useEffect, useState, type CSSProperties } from "react";
import { desktopApi } from "../../services/desktopApi";
import type { CoverPalette } from "../theme/coverPalette";
import { DEFAULT_LOOK, knownLook, loadLook, type RecapLook } from "./recapLook";

export function paletteStyle(palette: CoverPalette): CSSProperties {
  return {
    "--recap-primary": palette.primary,
    "--recap-secondary": palette.secondary,
    "--recap-highlight": palette.highlight,
    "--recap-shadow": palette.shadow,
    "--recap-angle": `${palette.angle}deg`,
  } as CSSProperties;
}

export function useRecapLooks(covers: readonly (string | null | undefined)[]): Map<string, RecapLook> {
  const wanted = [...new Set(covers.filter((cover): cover is string => !!cover))];
  const data = useQueries({
    queries: wanted.map((cover) => ({
      queryKey: ["cover", cover],
      queryFn: () => desktopApi.coverData(cover),
      enabled: cover.startsWith("https://") && !knownLook(cover),
      staleTime: Infinity,
      retry: false,
    })),
    combine: (results) => results.map((result) => result.data ?? (result.isError ? null : undefined)),
  });
  const [, redraw] = useState(0);
  const pending = wanted.filter((cover) => !knownLook(cover));
  const state = pending.map((cover) => `${cover}:${data[wanted.indexOf(cover)] === undefined ? 0 : 1}`).join("|");
  useEffect(() => {
    let current = true;
    for (const cover of pending) {
      const source = cover.startsWith("data:image/") ? cover : data[wanted.indexOf(cover)];
      if (source) void loadLook(cover, source).then(() => { if (current) redraw((value) => value + 1); });
    }
    return () => { current = false; };
  }, [state]);
  return new Map(wanted.flatMap((cover, index) => {
    const look = knownLook(cover) ?? (data[index] === null ? DEFAULT_LOOK : undefined);
    return look ? [[cover, look] as const] : [];
  }));
}

/** `ready` turns true once the colours are final, also when there are none. */
export function useRecapLook(cover: string | null | undefined): { look: RecapLook; style: CSSProperties; ready: boolean } {
  const look = useRecapLooks([cover]).get(cover ?? "");
  return { look: look ?? DEFAULT_LOOK, style: paletteStyle((look ?? DEFAULT_LOOK).palette), ready: !cover || !!look };
}
