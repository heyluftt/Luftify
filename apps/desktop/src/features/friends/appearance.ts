import type { CSSProperties } from "react";
import type { MessageKey } from "../../i18n";
import { ACCENT_HEX, isHex, matchingNameColor, profileInk } from "./color/color";
import type { ProfileStyle, SocialProfile } from "./friendsTypes";

/** Mirrors PROFILE_ACCENTS and PROFILE_BANNERS in luft-listen-together. */
export const PROFILE_ACCENTS = ["sky", "violet", "rose", "amber", "mint", "coral", "gold", "slate"] as const;
export const PROFILE_BANNERS = ["aurora", "sunset", "ocean", "nebula", "midnight", "city", "candy", "mono", "cover"] as const;
export type ProfileBanner = (typeof PROFILE_BANNERS)[number];
// alte bleiben auf profilen, die sie tragen
export const OFFERED_BANNERS: readonly string[] = ["cover", "aurora", "sunset", "nebula", "midnight"];
/** Mirrors PROFILE_FRAMES, PROFILE_EFFECTS and PROFILE_EMOJIS; "" is the default. */
export const PROFILE_FRAMES = ["", "none", "accent", "glow", "ember", "volt", "pulse", "wave", "orbit", "comet", "aurum", "record",
  "glass", "bearing", "mercury", "eclipse", "horizon", "kintsugi"] as const;
// nicht mehr im angebot
const FRAME_NOW: Record<string, string> = { prism: "glow", vinyl: "ember" };
export const shownFrame = <T extends string | undefined>(frame: T) => (frame && FRAME_NOW[frame]) || frame;
export const PROFILE_NAME_EFFECTS = ["", "shine", "glow", "rainbow", "fire", "ice", "glitch", "gold", "chrome", "neon", "holo", "magma"] as const;
// bringen eigene farben mit
const OWN_PALETTE = new Set(["rainbow", "fire", "ice", "gold", "holo", "magma"]);
export const usesNameColors = (effect: string | undefined) => !effect || !OWN_PALETTE.has(effect);
export const nameEffectLabel = (effect: string) => `profileLook.effect.${effect || "none"}` as MessageKey;
export const PROFILE_EFFECTS = ["", "stars", "sparkle", "waves", "veil", "lights", "petals", "rain", "spheres", "smoke", "silk"] as const;
export const PROFILE_EMOJIS = ["🎧", "🎶", "🔥", "✨", "💜", "💙", "🖤", "🌙", "☀️", "🌊", "🌸", "🍀",
  "☕", "🎮", "📚", "💤", "🚗", "🏋️", "🎉", "😎", "🥲", "🤍", "⚡", "🌈"] as const;
export const frameLabel = (frame: string) => `appearance.frame.${frame || "role"}` as MessageKey;
export const effectLabel = (effect: string) => `appearance.effect.${effect || "none"}` as MessageKey;

/** "" is the standard background (role colours or the cover being heard). */
export const DEFAULT_STYLE: ProfileStyle = { accent: "sky", banner: "" };

export const bannerLabel = (banner: string) => `appearance.banner.${banner}` as MessageKey;
export const accentLabel = (accent: string) => `badges.colorName.${accent}` as MessageKey;

/** The look a profile chose; profiles without one keep the plain look. */
export function profileLook(profile: Pick<SocialProfile, "style" | "favorite">) {
  const style = profile.style ?? null;
  const bannerMedia = style?.bannerMedia || undefined;
  // A cover banner without a profile song has nothing to show.
  const preset = style?.banner === "cover" && !profile.favorite?.coverUri ? undefined : style?.banner || undefined;
  // An effect also needs a canvas when the standard background is selected.
  const banner = bannerMedia ? "media" : preset || (style?.effect ? "mono" : undefined);
  const color = style?.color && isHex(style.color) ? style.color : undefined;
  const nameColor = style?.nameColor && isHex(style.nameColor) ? style.nameColor : undefined;
  const nameFrom = style?.nameFrom && isHex(style.nameFrom) ? style.nameFrom : undefined;
  return {
    accent: style?.accent,
    color,
    banner,
    bannerMedia,
    avatarMedia: style?.avatarMedia || undefined,
    cover: banner === "cover" ? profile.favorite?.coverUri : undefined,
    frame: style?.frame || undefined,
    effect: style?.effect || undefined,
    nameGradient: Boolean(style?.nameGradient),
    nameEffect: PROFILE_NAME_EFFECTS.find((effect) => effect && effect === style?.nameEffect),
    nameColor,
    nameFrom,
    emoji: style?.emoji ?? undefined,
  };
}

/** An own colour overrides the preset's `--profile-accent` on that element. */
export const accentColor = (color: string | null | undefined): CSSProperties | undefined =>
  color && isHex(color) ? { "--profile-accent": color, "--profile-on-accent": profileInk(color) } as CSSProperties : undefined;

export type ProfileLook = ReturnType<typeof profileLook>;

export function nameColors(look: Pick<ProfileLook, "nameGradient" | "nameColor" | "nameFrom" | "nameEffect" | "color" | "accent">) {
  const own = look.nameGradient && usesNameColors(look.nameEffect);
  const base = look.color ?? ACCENT_HEX[look.accent ?? "sky"] ?? ACCENT_HEX.sky!;
  const from = own ? look.nameFrom ?? base : base;
  return { own, from, to: (own ? look.nameColor : undefined) ?? matchingNameColor(from) };
}

export function nameAttrs(look: Parameters<typeof nameColors>[0]) {
  if (!look.nameGradient) return {};
  return {
    "data-gradient": true,
    style: { "--name-to": nameColors(look).to, ...(look.nameFrom ? { "--name-start": look.nameFrom } : {}) } as CSSProperties,
  };
}
