import type { ArtistRelease } from "@luft/protocol-types";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MediaTile } from "../../components/ui/MediaTile";
import { t } from "../../i18n";
import { MixContextMenu } from "../discovery/MixContextMenu";
import { homeEntityPath } from "../home/homeCopy";
import { usePlaybackActions } from "../playback/usePlayback";
import { releaseArtists, releaseKind } from "./releaseGroups";
import { useMuteArtist } from "./useMuteArtist";

export function ReleaseTile({ release, unheard }: { release: ArtistRelease; unheard: boolean }) {
  const navigate = useNavigate();
  const { playUri } = usePlaybackActions();
  const mute = useMuteArtist();
  const [menu, setMenu] = useState<{ x: number; y: number }>();
  const close = useCallback(() => setMenu(undefined), []);
  const artist = release.artists?.[0];
  return <>
    <MediaTile
      title={release.name}
      subtitle={[releaseKind(release), releaseArtists(release)].filter(Boolean).join(" · ")}
      image={release.coverUri}
      badge={unheard ? t("releases.unheardBadge") : undefined}
      openLabel={t("home.openItem", { name: release.name })}
      playLabel={t("home.playItem", { name: release.name })}
      onOpen={() => navigate(homeEntityPath(release.uri), { state: release })}
      onPlay={() => void playUri(release.uri)}
      menuLabel={t("releases.menu", { name: release.name })}
      {...(artist ? { onMenu: (x: number, y: number) => setMenu({ x, y }) } : {})}
    />
    {menu && artist && <MixContextMenu {...menu} onClose={close} items={[
      { label: t("releases.openArtist"), onSelect: () => navigate(homeEntityPath(artist.uri)) },
      { label: t("releases.mute", { artist: artist.name }), onSelect: () => mute(artist) },
    ]} />}
  </>;
}
