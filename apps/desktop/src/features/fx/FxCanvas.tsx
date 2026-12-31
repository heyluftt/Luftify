import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { attachFx, type FxOptions } from "./engine";

export function FxCanvas({ className, style, scene, seed, fps, pointer, maxScale, params, texture, still = false, tint = "" }: Omit<FxOptions, "still" | "tint"> & { still?: boolean; tint?: string; className?: string; style?: CSSProperties }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ params, texture, still, tint });
  useLayoutEffect(() => { live.current = { params, texture, still, tint }; });
  const textured = Boolean(texture);
  useEffect(() => {
    if (!canvas.current) return;
    return attachFx(canvas.current, {
      scene,
      still: () => live.current.still,
      tint: () => live.current.tint,
      params: () => live.current.params?.() ?? [0, 0, 0, 0],
      ...(textured ? { texture: () => live.current.texture?.() ?? null } : {}),
      ...(seed === undefined ? {} : { seed }), ...(fps === undefined ? {} : { fps }),
      ...(pointer === undefined ? {} : { pointer }), ...(maxScale === undefined ? {} : { maxScale }),
    });
  }, [scene, seed, fps, pointer, maxScale, textured]);
  return <canvas ref={canvas} className={className} style={style} aria-hidden="true" />;
}
