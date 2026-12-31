import { useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { memo, useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { t, type MessageKey } from "../../../i18n";
import { friendsSince } from "../profile/friendsTime";
import { DEFAULT_STYLE, accentColor, profileLook, usesNameColors } from "../appearance";
import { ACCENT_HEX } from "../color/color";
import { MAX_BIO_LENGTH } from "../customBadges";
import type { AchievementState, FriendsControls, SocialProfile } from "../friendsTypes";
import type { PickActivity } from "../media/useMediaPick";
import { BadgeInventory } from "../profile/BadgeInventory";
import { BannerPicker } from "../profile/BannerPicker";
import { ProfileColorField } from "../profile/ColorFields";
import { EffectPicker, FramePicker } from "../profile/LookPickers";
import { NameEffectField } from "../profile/NameEffectField";
import { NameGradientField } from "../profile/NameGradientField";
import { PictureField, type Picture } from "../profile/PictureField";
import { ProfileSongPicker } from "../profile/ProfileSongPicker";
import { friendsErrorText } from "../useFriends";
import { discardDraft, editDraft, keepBanner, patchStyle, useDraftStore } from "./draftStore";
import { EmojiField } from "./EmojiField";
import { saveDraft } from "./saveDraft";
import { StudioPane } from "./StudioPane";
import type { StudioDraft } from "./useProfileDraft";
import { useThrottled } from "./useThrottled";

const TABS = ["profile", "banner", "look", "badges"] as const;
type Tab = typeof TABS[number];
const TAB_TITLES: Record<Tab, MessageKey> = { profile: "friendsPage.tabProfile", banner: "appearance.banner", look: "friendsPage.tabLook", badges: "badgeInventory.tab" };

const setPicture = ({ avatar, motion }: Picture) => { editDraft({ avatar }); patchStyle({ avatarMedia: motion }); };
const setEffect = (effect: string) => patchStyle({ effect });
const setFrame = (frame: string) => patchStyle({ frame });
const setNameEffect = (nameEffect: string) => patchStyle({ nameEffect });
const setShownBadges = (shownBadges: string[] | null) => patchStyle({ shownBadges });

export const ProfileStudio = memo(function ProfileStudio({ me, draft, progress, nameChangeAt, controls, offline, onBusy }: {
  me: SocialProfile;
  draft: StudioDraft;
  progress: AchievementState[] | undefined;
  nameChangeAt: number | null;
  controls: FriendsControls;
  offline: boolean;
  // upload or cropper open
  onBusy: (busy: boolean) => void;
}) {
  const client = useQueryClient();
  const discards = useDraftStore((state) => state.discards);
  const [picture, setPictureActivity] = useState<PickActivity>("idle");
  const [banner, setBannerActivity] = useState<PickActivity>("idle");
  const [tab, setTab] = useState<Tab>("profile");
  const [saved, setSaved] = useState(false);
  const { current } = draft;
  // all tiles for every pointer move is too much
  const drawn = useThrottled(draft, 140);
  const look = profileLook(drawn.preview);
  const locked = controls.pending || offline;
  const busy = locked || picture === "working" || banner === "working";
  const holding = picture !== "idle" || banner !== "idle";
  const error = friendsErrorText(draft.error);
  const nameLocked = nameChangeAt !== null && nameChangeAt > Date.now();
  const renamed = draft.name.trim().toLowerCase() !== me.displayName.toLowerCase();
  useEffect(() => { onBusy(holding); }, [holding]);
  useEffect(() => () => onBusy(false), []);
  useEffect(() => { if (draft.changed) setSaved(false); }, [draft.changed]);
  const toSong = useCallback(() => {
    setTab("profile");
    window.setTimeout(() => document.getElementById("studio-song")?.querySelector("input")?.focus(), 60);
  }, []);
  const onTabKey = (event: KeyboardEvent) => {
    const at = TABS.indexOf(tab);
    const moves: Record<string, number> = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: -1 };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = TABS.at(move % TABS.length)!;
    setTab(next);
    document.getElementById(`studio-tab-${next}`)?.focus();
  };

  return <form className="studio" data-accent={drawn.current.accent} style={accentColor(drawn.current.color)} onSubmit={(event) => {
    event.preventDefault();
    if (!busy && draft.name.trim()) void saveDraft(client).then((done) => { if (done) setSaved(true); });
  }}>
    <div className="studio-head">
      <div className="ds-segmented" role="tablist" aria-label={t("friendsPage.design")} onKeyDown={onTabKey}>
        {TABS.map((key) => <button key={key} type="button" role="tab" id={`studio-tab-${key}`} aria-selected={tab === key} aria-controls={`studio-${key}`} tabIndex={tab === key ? 0 : -1}
          onClick={() => setTab(key)}>{t(TAB_TITLES[key])}</button>)}
      </div>
      {saved && !draft.changed && <small className="studio-saved" role="status"><Check size={14} aria-hidden="true" />{t("settings.saved")}</small>}
    </div>
    <StudioPane tab="profile" active={tab === "profile"} live={picture !== "idle"}>
      <div className="studio-column">
        <PictureField name={draft.name} picture={{ avatar: draft.avatar, motion: draft.style?.avatarMedia ?? null }} roles={me.roles} frame={look.frame}
          accent={look.accent} color={look.color} disabled={locked} discards={discards} onActivity={setPictureActivity} onChange={setPicture} />
        <fieldset>
          <legend><label htmlFor="studio-name">{t("listen.profileName")}</label></legend>
          <input id="studio-name" value={draft.name} maxLength={32} autoComplete="nickname" disabled={busy || nameLocked} required
            aria-describedby="studio-name-hint" onChange={(event) => editDraft({ name: event.currentTarget.value })} />
          <small id="studio-name-hint">{nameLocked ? t("profileLook.nameLocked", { date: friendsSince(nameChangeAt) })
            : renamed ? t("profileLook.nameRest") : t("profileLook.nameUnique")}</small>
        </fieldset>
        <fieldset>
          <legend><label htmlFor="studio-bio">{t("friendProfile.bio")}</label></legend>
          <EmojiField value={current.emoji ?? null} disabled={busy} onChange={(emoji) => patchStyle({ emoji })}>
            <input id="studio-bio" value={draft.bio} maxLength={MAX_BIO_LENGTH} placeholder={t("friendProfile.bioPlaceholder")} disabled={busy}
              onChange={(event) => editDraft({ bio: event.currentTarget.value })} />
          </EmojiField>
        </fieldset>
      </div>
      <div className="studio-column">
        <fieldset id="studio-song">
          <legend>{t("appearance.song")}</legend>
          <ProfileSongPicker value={draft.favorite} disabled={busy} onChange={(track) => {
            editDraft({ favorite: track });
            if (!track && draft.style?.banner === "cover") patchStyle({ banner: DEFAULT_STYLE.banner });
          }} />
        </fieldset>
      </div>
    </StudioPane>
    <StudioPane tab="banner" active={tab === "banner"} live={banner !== "idle"}>
      <div className="studio-column">
        <BannerPicker style={drawn.current} own={draft.ownBanner} onOwn={keepBanner} favorite={draft.favorite} disabled={locked} discards={discards}
          onActivity={setBannerActivity} onPick={patchStyle} onChooseSong={toSong} />
      </div>
      <div className="studio-column">
        <fieldset>
          <legend>{t("appearance.effect")}</legend>
          <EffectPicker profile={drawn.preview} style={drawn.current} disabled={busy} onPick={setEffect} />
        </fieldset>
      </div>
    </StudioPane>
    <StudioPane tab="look" active={tab === "look"}>
      <div className="studio-column">
        <fieldset>
          <legend>{t("appearance.frame")}</legend>
          <FramePicker profile={drawn.preview} style={drawn.current} disabled={busy} onPick={setFrame} />
        </fieldset>
      </div>
      <div className="studio-column">
        <fieldset>
          <legend>{t("profileLook.color")}</legend>
          <ProfileColorField accent={current.accent} color={current.color ?? null} disabled={busy} onChange={patchStyle} />
        </fieldset>
        <fieldset>
          <legend>{t("profileLook.name")}</legend>
          <NameEffectField profile={drawn.preview} style={drawn.current} disabled={busy} onPick={setNameEffect} />
          {usesNameColors(current.nameEffect) && <NameGradientField on={Boolean(current.nameGradient)} from={current.nameFrom ?? null} to={current.nameColor ?? null}
            base={current.color ?? ACCENT_HEX[current.accent] ?? ACCENT_HEX.sky!} disabled={busy} onChange={patchStyle} />}
        </fieldset>
      </div>
    </StudioPane>
    <StudioPane tab="badges" active={tab === "badges"} single>
      <div className="studio-column">
        <BadgeInventory profile={drawn.preview} shown={draft.style?.shownBadges ?? null} progress={progress} disabled={busy} onChange={setShownBadges} />
        <label className="own-profile-toggle">
          <strong>{t("friendsPage.trophyRow")}</strong>
          <span className="switch"><input type="checkbox" checked={Boolean(draft.style?.showTrophies)} disabled={busy}
            onChange={(event) => patchStyle({ showTrophies: event.currentTarget.checked })} /><span /></span>
        </label>
      </div>
    </StudioPane>
    {draft.changed && <div className="studio-actions">
      {error ? <small className="friends-inline-error" role="alert">{error}</small> : <small>{t("appearance.unsaved")}</small>}
      <button type="button" className="secondary-button" disabled={controls.pending} onClick={discardDraft}>{t("friendsPage.discard")}</button>
      <button type="submit" className="primary-button" disabled={busy || !draft.name.trim() || !draft.changed}>
        {t(controls.pending ? "friends.working" : "listen.save")}
      </button>
    </div>}
  </form>;
});
