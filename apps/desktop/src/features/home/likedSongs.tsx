import type { EntitySummary } from "@luft/protocol-types";
import { Heart } from "lucide-react";
import { t } from "../../i18n";
import { LIKED_COLLECTION_URI, formatTrackCount } from "../library/libraryPresentation";

// no playlists or plays yet
export function likedSongsEntry(count: number): EntitySummary | undefined {
  if (count <= 0) return undefined;
  return { uri: LIKED_COLLECTION_URI, name: t("library.liked"), subtitle: formatTrackCount(count) };
}

export const isLikedSongs = (item: Pick<EntitySummary, "uri">) => item.uri === LIKED_COLLECTION_URI;

export function LikedCover({ size }: { size: "small" | "feature" }) {
  return (
    <span className={`album-art ${size} ds-liked-cover`} aria-hidden="true">
      <Heart size={size === "small" ? 20 : 64} fill="currentColor" />
    </span>
  );
}
