import { useLayoutEffect, useRef, useState } from "react";
import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";
import { NAME_SCENES } from "../../fx/names/nameScenes";
import { nameMargin, nameTexture } from "../../fx/names/nameTexture";
import { nameAttrs, nameColors, type ProfileLook } from "../appearance";

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as [number, number, number];

// der echte text bleibt unsichtbar drunter
export function ProfileName({ look, name, as: Tag = "span" }: { look: ProfileLook; name: string; as?: "span" | "strong" }) {
  const scene = look.nameEffect && fxAvailable() ? NAME_SCENES[look.nameEffect] : undefined;
  const text = useRef<HTMLElement>(null);
  const [drawn, setDrawn] = useState<{ picture: HTMLCanvasElement; em: number; margin: number } | null>(null);
  useLayoutEffect(() => {
    const element = text.current;
    if (!scene || !element) { setDrawn(null); return; }
    let gone = false;
    const draw = () => {
      if (gone) return;
      const picture = nameTexture(element, name);
      const size = Number.parseFloat(getComputedStyle(element).fontSize);
      const margin = nameMargin(size);
      setDrawn(picture && { picture, margin, em: size / ((element.offsetHeight + margin * 2) / 2) });
    };
    draw();
    void document.fonts?.ready.then(draw);
    const watch = new ResizeObserver(draw);
    watch.observe(element);
    return () => { gone = true; watch.disconnect(); };
  }, [scene, name]);
  if (!scene) return <Tag className="profile-name" {...nameAttrs(look)}>{name}</Tag>;
  const { from, to, own } = nameColors(look);
  const second = channels(to);
  return <Tag ref={text as never} className="profile-name" data-effect={look.nameEffect} data-drawn={drawn ? "" : undefined}>{name}
    {drawn && <FxCanvas scene={scene} fps={30} pointer seed={own ? 1 : 0} texture={() => drawn.picture} params={() => [drawn.em, ...second]}
      style={{ left: -drawn.margin, top: -drawn.margin, width: `calc(100% + ${drawn.margin * 2}px)`, height: `calc(100% + ${drawn.margin * 2}px)`, color: from }} />}
  </Tag>;
}
