import { useMutation } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { desktopApi } from "../../services/desktopApi";
import { t } from "../../i18n";
import type { ListenTogetherStatus, SharedQueueEdit } from "./listenTogetherTypes";
import { RoomMusicPicker } from "./RoomMusicPicker";
import { RoomNowPlaying } from "./RoomNowPlaying";
import { RoomQueueList } from "./RoomQueueList";

export function SharedQueuePanel({ status, compact = false }: { status: ListenTogetherStatus; compact?: boolean }) {
  const submitting = useRef(false);
  const mutation = useMutation({
    mutationFn: ({ roomId, edit }: { roomId: string; edit: SharedQueueEdit }) => desktopApi.listenTogetherQueueEdit(roomId, edit),
    retry: false,
    onSettled: () => { submitting.current = false; },
  });
  const disabled = !status.roomId || status.connection !== "online" || mutation.isPending;
  // Rows keep this identity across status updates; it reads the latest values.
  const latest = useRef({ disabled, roomId: status.roomId });
  latest.current = { disabled, roomId: status.roomId };
  const edit = useCallback((action: SharedQueueEdit) => {
    const { disabled: blocked, roomId } = latest.current;
    if (blocked || submitting.current || !roomId) return;
    submitting.current = true;
    mutation.mutate({ roomId, edit: action });
  }, [mutation.mutate]);

  return <div className="shared-queue">
    <RoomNowPlaying status={status} />
    <RoomMusicPicker status={status} disabled={disabled} shelf={!compact} onEdit={edit} />
    {mutation.isError && <p className="room-add-status" data-error="true" role="alert">{queueError(mutation.error)}</p>}
    <RoomQueueList status={status} disabled={disabled} onEdit={edit} />
  </div>;
}

function queueError(error: unknown): string {
  const message = typeof error === "object" && error && "message" in error ? error.message : error;
  if (message === "listen.queueUncertain") return t("listen.queueUncertain");
  if (message === "listen.queueUnavailable") return t("listen.queueUnavailable");
  return t("listen.queueConflict");
}
