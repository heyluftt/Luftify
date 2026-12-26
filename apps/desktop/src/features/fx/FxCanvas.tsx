import { useEffect, useRef, type CSSProperties } from "react";
import { attachFx, type FxOptions } from "./engine";

export function FxCanvas({ className, style, scene, seed, fps, pointer, maxScale, params, texture }: FxOptions & { className?: string; style?: CSSProperties }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ params, texture });
  live.current = { params, texture };
  const textured = Boolean(texture);
  useEffect(() => {
    if (!canvas.current) return;
    return attachFx(canvas.current, {
      scene,
      params: () => live.current.params?.() ?? [0, 0, 0, 0],
      ...(textured ? { texture: () => live.current.texture?.() ?? null } : {}),
      ...(seed === undefined ? {} : { seed }), ...(fps === undefined ? {} : { fps }),
      ...(pointer === undefined ? {} : { pointer }), ...(maxScale === undefined ? {} : { maxScale }),
    });
  }, [scene, seed, fps, pointer, maxScale, textured]);
  return <canvas ref={canvas} className={className} style={style} aria-hidden="true" />;
}
