import { AlbumArt } from "../../components/AlbumArt";
import { t } from "../../i18n";
import { isAchievement, rewardOf } from "../friends/achievements/achievements";
import { MedalCoin } from "../friends/achievements/MedalCoin";
import { RewardPreview } from "../friends/achievements/RewardPreview";
import { rewardText } from "../friends/achievements/rewardText";
import { RoleAvatar } from "../friends/RoleBadge";
import { useFriends } from "../friends/useFriends";
import { NOTICE_ICONS } from "./noticeIcons";
import type { AppNotice } from "./noticeStore";

const wonBy = (notice: AppNotice) => {
  const id = notice.kind === "achievement" ? notice.id.slice("achievement-".length) : "";
  return isAchievement(id) ? id : null;
};

export function NoticeFace({ notice, fresh = false }: { notice: AppNotice; fresh?: boolean }) {
  const Icon = NOTICE_ICONS[notice.kind];
  const won = wonBy(notice);
  if (won) return <span className="notice-face" data-coin="" aria-hidden="true"><MedalCoin id={won} done won={fresh} /></span>;
  const { person } = notice;
  return <span className="notice-face" data-symbol={person ? undefined : ""} aria-hidden="true">
    {person ? <><RoleAvatar name={person.name} uri={person.avatarUri} roles={person.roles} frame={person.frame} accent={person.accent} color={person.color} /><i><Icon size={11} /></i></>
      : <Icon size={18} />}
  </span>;
}

export function NoticeCopy({ notice, time }: { notice: AppNotice; time?: string | undefined }) {
  const won = wonBy(notice);
  const reward = won ? rewardOf(won) : undefined;
  const text = notice.text ?? (notice.kind === "chat" ? t("notice.message") : undefined);
  return <span className="notice-copy">
    <strong><b>{notice.title}</b>{(notice.count ?? 0) > 1 && <em>{notice.count}</em>}{time && <time>{time}</time>}</strong>
    {text && <small>{text}</small>}
    {reward && <small className="notice-reward">{rewardText(reward)}</small>}
  </span>;
}

/** Cover or reward on the right. */
export function NoticeAside({ notice }: { notice: AppNotice }) {
  const me = useFriends().data?.snapshot?.me;
  const won = wonBy(notice);
  const reward = won ? rewardOf(won) : undefined;
  if (reward && me) return <span className="notice-aside"><RewardPreview reward={reward} me={me} /></span>;
  return notice.coverUri ? <span className="notice-aside" data-cover="" aria-hidden="true"><AlbumArt title="" image={notice.coverUri} size="small" /></span> : null;
}
