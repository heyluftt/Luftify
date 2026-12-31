import { useLayoutEffect, useRef, useState } from "react";
import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";
import { NAME_SCENES, nameRoom } from "../../fx/names/nameScenes";
import { nameMargin, nameParts, nameTexture, type NamePicture } from "../../fx/names/nameTexture";
import { onRatio } from "../../fx/ratio";
import { nameAttrs, nameColors, type ProfileLook } from "../appearance";

interface Drawn { picture: NamePicture; em: number; margin: number; fine: number }

// der echte text bleibt unsichtbar drunter
export function ProfileName({ look, name, as: Tag = "span" }: { look: ProfileLook; name: string; as?: "span" | "strong" }) {
  const effect = look.nameEffect ?? "";
  const scene = effect && fxAvailable() ? NAME_SCENES[effect] : undefined;
  const text = useRef<HTMLElement>(null);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  useLayoutEffect(() => {
    const element = text.current;
    if (!scene || !element) { setDrawn(null); return; }
    let gone = false;
    const draw = (fresh = false) => {
      if (gone) return;
      const picture = nameTexture(element, name, nameRoom(effect), fresh);
      if (!picture) { setDrawn(null); return; }
      const size = Number.parseFloat(getComputedStyle(element).fontSize);
      const margin = nameMargin(size, nameRoom(effect));
      const fine = Math.max(size < 28 ? 2 : effect === "fire" ? 1.25 : 1.5, window.devicePixelRatio || 1);
      setDrawn((now) => now?.picture === picture && now.fine === fine ? now : { picture, margin, em: size / ((element.offsetHeight + margin * 2) / 2), fine });
    };
    draw();
    if (document.fonts?.status === "loading") void document.fonts.ready.then(() => draw(true));
    const watch = new ResizeObserver(() => draw());
    watch.observe(element);
    const quiet = onRatio(() => draw());
    return () => { gone = true; watch.disconnect(); quiet(); };
  }, [scene, effect, name]);
  if (!scene) return <Tag className="profile-name" {...nameAttrs(look)}>{name}</Tag>;
  const { from, to, own } = nameColors(look);
  let end = 0;
  return <Tag ref={text as never} className="profile-name" data-effect={effect}>
    {nameParts(name).map((part) => {
      end += part.text.length;
      return part.emoji && end <= (drawn?.picture.fits ?? end) ? <span key={end} style={{ color: "var(--text)" }}>{part.text}</span> : part.text;
    })}
    {drawn && <FxCanvas scene={scene} fps={30} pointer maxScale={drawn.fine} seed={own ? 1 : 0} tint={`${from}${to}${name}${drawn.margin}`}
      texture={() => drawn.picture.image} params={() => [drawn.em, drawn.picture.base, drawn.picture.cap, Number.parseInt(to.slice(1, 7), 16)]}
      style={{ left: -drawn.margin, top: -drawn.margin, width: `calc(100% + ${drawn.margin * 2}px)`, height: `calc(100% + ${drawn.margin * 2}px)`, color: from }} />}
  </Tag>;
}
