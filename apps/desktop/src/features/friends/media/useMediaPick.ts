import { useEffect, useState } from "react";
import { t } from "../../../i18n";
import type { Crop } from "./MediaCropper";
import { croppable, MAX_INPUT_BYTES } from "./prepareMedia";
import { useMediaUpload } from "./useMediaUpload";

export type PickActivity = "idle" | "cropping" | "working";
export type MediaUpload = ReturnType<typeof useMediaUpload>;

export function useMediaPick({ discards, onActivity, onFile }: {
  discards: number;
  onActivity: (activity: PickActivity) => void;
  onFile: (media: MediaUpload, file: File, crop?: Crop) => Promise<void>;
}) {
  const media = useMediaUpload();
  const [cropping, setCropping] = useState<File>();
  const activity: PickActivity = media.phase !== "idle" ? "working" : cropping ? "cropping" : "idle";
  const cancel = () => { media.reset(); setCropping(undefined); };
  useEffect(() => { onActivity(activity); }, [activity]);
  useEffect(() => () => onActivity("idle"), []);
  useEffect(cancel, [discards]);

  const use = (file: File, crop?: Crop) => { setCropping(undefined); void onFile(media, file, crop); };
  const pick = async (file: File) => {
    media.reset();
    if (file.size > MAX_INPUT_BYTES) return media.fail(t("profileLook.error.size"));
    if (await croppable(file)) setCropping(file);
    else use(file);
  };
  const unreadable = () => {
    setCropping(undefined);
    media.fail(t(cropping?.type.startsWith("video/") ? "profileLook.error.video" : "profileLook.error.type"));
  };
  return { media, cropping, working: activity === "working", pick, use, cancel, unreadable };
}
