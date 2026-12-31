import type { SharedTrack } from "../../listen-together/listenTogetherTypes";
import { DEFAULT_STYLE } from "../appearance";
import type { ProfileStyle, SocialAction, SocialProfile } from "../friendsTypes";

export interface DraftFields { name: string; avatar: string | null; bio: string; style: ProfileStyle | null; favorite: SharedTrack | null }
// base = last server state
export interface ProfileDraft { owner: string; base: DraftFields; fields: DraftFields; ownBanner: string | null; error?: unknown }

type StyleKey = keyof ProfileStyle;
const OPTIONAL = ["frame", "effect", "nameEffect", "emoji", "color", "nameColor", "nameFrom", "avatarMedia", "bannerMedia", "shownBadges"] as const;
const KEYS: readonly StyleKey[] = ["accent", "banner", "nameGradient", "showTrophies", ...OPTIONAL];
// only make sense together
const PAIRS: readonly (readonly StyleKey[])[] = [["accent", "color"], ["banner", "bannerMedia"], ["nameGradient", "nameColor", "nameFrom"]];
const GROUPS = [...PAIRS, ...KEYS.filter((key) => !PAIRS.some((pair) => pair.includes(key))).map((key) => [key] as const)];

// field by field, server order varies
const sameKey = (a: ProfileStyle, b: ProfileStyle, key: StyleKey) => JSON.stringify(a[key] || null) === JSON.stringify(b[key] || null);
const sameStyle = (a: ProfileStyle | null, b: ProfileStyle | null) => a && b ? KEYS.every((key) => sameKey(a, b, key)) : !a && !b;

// nothing chosen stays null
export function tidy(style: ProfileStyle | null): ProfileStyle | null {
  if (!style) return null;
  const tidied: ProfileStyle = {
    accent: style.accent, banner: style.banner,
    ...(style.nameGradient ? { nameGradient: true } : {}), ...(style.showTrophies ? { showTrophies: true } : {}),
  };
  for (const key of OPTIONAL) {
    const value = style[key];
    if (value) Object.assign(tidied, { [key]: value });
  }
  if (!tidied.nameGradient) { delete tidied.nameColor; delete tidied.nameFrom; }
  return tidied;
}

// the server refuses badges that were taken away
function ownedOnly(style: ProfileStyle | null, me: SocialProfile): ProfileStyle | null {
  if (!style?.shownBadges) return style;
  const owned = new Set([
    ...(me.roles ?? []).map((role) => `role:${role}`),
    ...(me.badges ?? []).map((id) => `badge:${id}`),
    ...(me.achievements ?? []).map((id) => `quest:${id}`),
  ]);
  const shownBadges = style.shownBadges.filter((key) => owned.has(key));
  return shownBadges.length === style.shownBadges.length ? style : { ...style, shownBadges };
}

const fieldsOf = (me: SocialProfile): DraftFields => ({
  name: me.displayName, avatar: me.avatarUri ?? null, bio: me.bio ?? "", style: ownedOnly(me.style ?? null, me), favorite: me.favorite ?? null,
});

function mergeStyle(base: ProfileStyle | null, mine: ProfileStyle | null, next: ProfileStyle | null, ownPicture: boolean): ProfileStyle | null {
  if (JSON.stringify(base) === JSON.stringify(next)) return mine;
  if (!ownPicture && sameStyle(tidy(mine), tidy(base))) return next;
  const was = tidy(base) ?? DEFAULT_STYLE;
  const now = tidy(mine) ?? DEFAULT_STYLE;
  const server = next ?? DEFAULT_STYLE;
  const merged = { ...(mine ?? DEFAULT_STYLE) };
  for (const group of GROUPS) {
    const edited = group.some((key) => !sameKey(now, was, key)) || (ownPicture && group.includes("avatarMedia"));
    if (edited || group.every((key) => sameKey(was, server, key))) continue;
    for (const key of group) Object.assign(merged, { [key]: server[key] });
  }
  return merged;
}

const merge = <T,>(base: T, mine: T, next: T, same: (a: T, b: T) => boolean) => same(mine, base) && !same(base, next) ? next : mine;
const sameText = (a: string, b: string) => a.trim() === b.trim();
const sameTrack = (a: SharedTrack | null, b: SharedTrack | null) => (a?.uri ?? null) === (b?.uri ?? null);

// three-way, own edits win
export function rebase(draft: ProfileDraft | null, me: SocialProfile): ProfileDraft {
  const next = fieldsOf(me);
  if (!draft || draft.owner !== me.id) return { owner: me.id, base: next, fields: next, ownBanner: next.style?.bannerMedia ?? null };
  const { base } = draft;
  const style = ownedOnly(draft.fields.style, me);
  if (style === draft.fields.style && JSON.stringify(base) === JSON.stringify(next)) return draft;
  const mine = { ...draft.fields, style };
  const ownPicture = mine.avatar !== base.avatar || (mine.style?.avatarMedia || null) !== (base.style?.avatarMedia || null);
  const banner = next.style?.bannerMedia;
  return {
    ...draft,
    base: next,
    fields: {
      name: merge(base.name, mine.name, next.name, sameText),
      avatar: ownPicture ? mine.avatar : next.avatar,
      bio: merge(base.bio, mine.bio, next.bio, sameText),
      style: mergeStyle(base.style, mine.style, next.style, ownPicture),
      favorite: merge(base.favorite, mine.favorite, next.favorite, sameTrack),
    },
    ownBanner: banner && draft.ownBanner === (base.style?.bannerMedia ?? null) ? banner : draft.ownBanner,
  };
}

// `fields` take the server's wording once sent
export const SAVE_STEPS: readonly { fields: readonly (keyof DraftFields)[]; action: (draft: ProfileDraft) => SocialAction | null }[] = [
  { fields: ["name", "avatar"], action: ({ base, fields }) => fields.name.trim() !== base.name || fields.avatar !== base.avatar
    ? { type: "updateProfile", profile: { displayName: fields.name.trim(), avatarUri: fields.avatar } } : null },
  { fields: ["bio"], action: ({ base, fields }) => (fields.bio.trim() || null) !== (base.bio || null) ? { type: "setBio", bio: fields.bio.trim() || null } : null },
  { fields: [], action: ({ base, fields }) => sameStyle(tidy(fields.style), tidy(base.style)) ? null : { type: "setStyle", style: tidy(fields.style) } },
  { fields: ["favorite"], action: ({ base, fields }) => sameTrack(fields.favorite, base.favorite) ? null : { type: "setFavorite", track: fields.favorite } },
];

export const isChanged = (draft: ProfileDraft) => SAVE_STEPS.some((step) => step.action(draft) !== null);

// older servers drop unknown fields silently
export const keptStyle = (me: SocialProfile, sent: ProfileStyle | null) => sameStyle(tidy(ownedOnly(me.style ?? null, me)), sent);

export const profileFrom = (draft: ProfileDraft, me: SocialProfile): SocialProfile => ({
  ...me, displayName: draft.fields.name.trim() || me.displayName, avatarUri: draft.fields.avatar,
  bio: draft.fields.bio.trim() || null, style: tidy(draft.fields.style), favorite: draft.fields.favorite,
});
