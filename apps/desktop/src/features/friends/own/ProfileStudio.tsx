import { Check, SmilePlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { t, type MessageKey } from "../../../i18n";
import { friendsSince } from "../profile/friendsTime";
import { DEFAULT_STYLE, PROFILE_EMOJIS, accentColor, usesNameColors } from "../appearance";
import { ACCENT_HEX } from "../color/color";
import { MAX_BIO_LENGTH } from "../customBadges";
import type { AchievementState, FriendsControls, SocialProfile } from "../friendsTypes";
import { BadgeInventory } from "../profile/BadgeInventory";
import { BannerPicker } from "../profile/BannerPicker";
import { ProfileColorField } from "../profile/ColorFields";
import { EffectPicker, FramePicker } from "../profile/LookPickers";
import { NameEffectField } from "../profile/NameEffectField";
import { NameGradientField } from "../profile/NameGradientField";
import { PictureField } from "../profile/PictureField";
import { ProfileSongPicker } from "../profile/ProfileSongPicker";
import { useProfileDraft } from "./useProfileDraft";

const TABS = ["profile", "banner", "look", "badges"] as const;
type Tab = typeof TABS[number];
const TAB_TITLES: Record<Tab, MessageKey> = { profile: "friendsPage.tabProfile", banner: "appearance.banner", look: "friendsPage.tabLook", badges: "badgeInventory.tab" };

export function ProfileStudio({ me, progress, nameChangeAt, controls, offline, onPreview }: {
  me: SocialProfile;
  progress: AchievementState[] | undefined;
  nameChangeAt: number | null;
  controls: FriendsControls;
  offline: boolean;
  onPreview: (profile: SocialProfile | null, unsaved: boolean) => void;
}) {
  const draft = useProfileDraft(me, controls, offline);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("profile");
  const [saved, setSaved] = useState(false);
  const { current, busy, locked, preview } = draft;
  const nameLocked = nameChangeAt !== null && nameChangeAt > Date.now();
  const renamed = draft.name.trim().toLowerCase() !== me.displayName.toLowerCase();
  const key = JSON.stringify(preview);
  useEffect(() => { onPreview(preview, draft.changed); }, [key, draft.changed]);
  useEffect(() => () => onPreview(null, false), []);
  useEffect(() => { if (draft.changed) setSaved(false); }, [draft.changed]);
  const toSong = () => {
    setTab("profile");
    window.setTimeout(() => document.getElementById("studio-song")?.querySelector("input")?.focus(), 60);
  };

  return <form className="studio" data-accent={current.accent} style={accentColor(current.color)} onSubmit={(event) => {
    event.preventDefault();
    draft.save(() => setSaved(true));
  }}>
    <div className="studio-head">
      <div className="ds-segmented" role="tablist" aria-label={t("friendsPage.design")}>
        {TABS.map((key) => <button key={key} type="button" role="tab" id={`studio-tab-${key}`} aria-selected={tab === key} aria-controls={`studio-${key}`}
          onClick={() => setTab(key)}>{t(TAB_TITLES[key])}</button>)}
      </div>
      {saved && !draft.changed && <small className="studio-saved" role="status"><Check size={14} aria-hidden="true" />{t("settings.saved")}</small>}
    </div>
    <div className="studio-pane" role="tabpanel" id={`studio-profile`} aria-labelledby={`studio-tab-profile`} hidden={tab !== "profile"}>
      <div className="studio-column">
        <PictureField name={draft.name} picture={{ avatar: draft.avatar, motion: draft.style?.avatarMedia ?? null }} roles={me.roles} frame={draft.look?.frame}
          accent={draft.look?.accent} color={draft.look?.color ?? undefined} disabled={locked} onBusy={draft.onBusy}
          onChange={(picture) => { draft.setAvatar(picture.avatar); draft.patch({ avatarMedia: picture.motion }); }} />
        <fieldset>
          <legend><label htmlFor="studio-name">{t("listen.profileName")}</label></legend>
          <input id="studio-name" value={draft.name} maxLength={32} autoComplete="nickname" disabled={busy || nameLocked} required
            aria-describedby="studio-name-hint" onChange={(event) => draft.setName(event.currentTarget.value)} />
          <small id="studio-name-hint">{nameLocked ? t("profileLook.nameLocked", { date: friendsSince(nameChangeAt) })
            : renamed ? t("profileLook.nameRest") : t("profileLook.nameUnique")}</small>
        </fieldset>
        <fieldset>
          <legend><label htmlFor="studio-bio">{t("friendProfile.bio")}</label></legend>
          <div className="own-profile-bio-row">
            <button type="button" className="own-profile-bio-emoji" aria-expanded={emojiOpen} aria-controls="studio-emojis" disabled={busy}
              title={t("appearance.emoji")} aria-label={t("appearance.emoji")} onClick={() => setEmojiOpen(!emojiOpen)}>
              {current.emoji ?? <SmilePlus size={18} aria-hidden="true" />}
            </button>
            <input id="studio-bio" value={draft.bio} maxLength={MAX_BIO_LENGTH} placeholder={t("friendProfile.bioPlaceholder")} disabled={busy}
              onChange={(event) => draft.setBio(event.currentTarget.value)} />
          </div>
          {emojiOpen && <div id="studio-emojis" className="own-profile-emojis" role="radiogroup" aria-label={t("appearance.emoji")}>
            <button type="button" role="radio" aria-checked={!draft.style?.emoji} disabled={busy} onClick={() => { draft.patch({ emoji: null }); setEmojiOpen(false); }}
              title={t("appearance.emojiNone")} aria-label={t("appearance.emojiNone")}><X size={15} aria-hidden="true" /></button>
            {PROFILE_EMOJIS.map((emoji) => <button key={emoji} type="button" role="radio" aria-checked={draft.style?.emoji === emoji} disabled={busy}
              aria-label={emoji} onClick={() => { draft.patch({ emoji }); setEmojiOpen(false); }}>{emoji}</button>)}
          </div>}
        </fieldset>
      </div>
      <div className="studio-column">
        <fieldset id="studio-song">
          <legend>{t("appearance.song")}</legend>
          <ProfileSongPicker value={draft.favorite} disabled={busy} onChange={(track) => {
            draft.setFavorite(track);
            if (!track && draft.style?.banner === "cover") draft.patch({ banner: DEFAULT_STYLE.banner });
          }} />
        </fieldset>
      </div>
    </div>
    <div className="studio-pane" role="tabpanel" id={`studio-banner`} aria-labelledby={`studio-tab-banner`} hidden={tab !== "banner"}>
      <div className="studio-column">
        <BannerPicker style={current} own={draft.ownBanner} onOwn={draft.setOwnBanner} favorite={draft.favorite} disabled={locked} onBusy={draft.onBusy}
          onPick={draft.patch} onChooseSong={toSong} />
      </div>
      <div className="studio-column">
        <fieldset>
          <legend>{t("appearance.effect")}</legend>
          <EffectPicker profile={preview} style={current} disabled={busy} onPick={(effect) => draft.patch({ effect })} />
        </fieldset>
      </div>
    </div>
    <div className="studio-pane" role="tabpanel" id={`studio-look`} aria-labelledby={`studio-tab-look`} hidden={tab !== "look"}>
      <div className="studio-column">
        <fieldset>
          <legend>{t("appearance.frame")}</legend>
          <FramePicker profile={preview} style={current} disabled={busy} onPick={(frame) => draft.patch({ frame })} />
        </fieldset>
      </div>
      <div className="studio-column">
        <fieldset>
          <legend>{t("profileLook.color")}</legend>
          <ProfileColorField accent={current.accent} color={current.color ?? null} disabled={busy} onChange={draft.patch} />
        </fieldset>
        <fieldset>
          <legend>{t("profileLook.name")}</legend>
          <NameEffectField profile={preview} style={current} disabled={busy} onPick={(nameEffect) => draft.patch({ nameEffect })} />
          {usesNameColors(current.nameEffect) && <NameGradientField on={Boolean(current.nameGradient)} from={current.nameFrom ?? null} to={current.nameColor ?? null}
            base={current.color ?? ACCENT_HEX[current.accent] ?? ACCENT_HEX.sky!} disabled={busy} onChange={draft.patch} />}
        </fieldset>
      </div>
    </div>
    <div className="studio-pane" role="tabpanel" id={`studio-badges`} aria-labelledby={`studio-tab-badges`} hidden={tab !== "badges"} data-single="">
      <div className="studio-column">
        <BadgeInventory profile={me} shown={draft.style?.shownBadges ?? null} progress={progress} disabled={busy} onChange={(shownBadges) => draft.patch({ shownBadges })} />
        <label className="own-profile-toggle">
          <strong>{t("friendsPage.trophyRow")}</strong>
          <span className="switch"><input type="checkbox" checked={Boolean(draft.style?.showTrophies)} disabled={busy}
            onChange={(event) => draft.patch({ showTrophies: event.currentTarget.checked })} /><span /></span>
        </label>
      </div>
    </div>
    {(draft.changed || draft.saveError) && <div className="studio-actions">
      {draft.saveError ? <small className="friends-inline-error" role="alert">{draft.saveError}</small> : <small>{t("appearance.unsaved")}</small>}
      <button type="button" className="secondary-button" disabled={controls.pending} onClick={draft.reset}>{t("friendsPage.discard")}</button>
      <button type="submit" className="primary-button" disabled={busy || !draft.name.trim() || !draft.changed}>
        {t(controls.pending ? "friends.working" : "listen.save")}
      </button>
    </div>}
  </form>;
}
