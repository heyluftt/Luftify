import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { cachedCover, coverProtocolAvailable, coverProtocolUrl, coverQueryOptions, subscribeCoverProtocol } from "./coverQuery";

const SIZE = 40;
const EDGE = 10;

/** A cover as a soft glow, blurred once into a tiny picture instead of with a live filter. */
export function SoftCover({ image, className }: { image: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const queryClient = useQueryClient();
  const remote = image.startsWith("https://") ? image : undefined;
  const protocol = useSyncExternalStore(subscribeCoverProtocol, coverProtocolAvailable);
  const url = remote && protocol ? coverProtocolUrl(remote, "small") : undefined;
  const cached = remote && !url ? cachedCover(queryClient, remote, "small") : undefined;
  const { data } = useQuery({ ...coverQueryOptions(remote ?? "", "small"), enabled: Boolean(remote) && !url, ...(cached ? { initialData: cached } : {}) });
  const source = url ?? (remote ? data : image.startsWith("data:image/") ? image : undefined);
  useEffect(() => {
    const element = canvas.current;
    const pen = element?.getContext("2d");
    if (!element || !pen || !source) return;
    let gone = false;
    const picture = new Image();
    picture.onload = () => {
      if (gone) return;
      pen.clearRect(0, 0, SIZE, SIZE);
      pen.filter = "blur(5px)";
      pen.drawImage(picture, -EDGE, -EDGE, SIZE + EDGE * 2, SIZE + EDGE * 2);
      element.dataset.ready = "";
    };
    picture.src = source;
    return () => { gone = true; };
  }, [source]);
  return <canvas ref={canvas} width={SIZE} height={SIZE} className={className ? `soft-cover ${className}` : "soft-cover"} aria-hidden="true" />;
}
