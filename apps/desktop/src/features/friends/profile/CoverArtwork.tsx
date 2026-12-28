import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { desktopApi } from "../../../services/desktopApi";
import { REEDED_COVER } from "../../fx/backdrops/coverBackdrop";
import { fxAvailable } from "../../fx/engine";
import { FxCanvas } from "../../fx/FxCanvas";

/** The soft cover underneath stays until this one has its picture. */
export function CoverArtwork({ cover, still }: { cover: string; still: boolean }) {
  const { data = cover.startsWith("data:image/") ? cover : undefined } = useQuery({
    queryKey: ["cover", cover], queryFn: () => desktopApi.coverData(cover), enabled: cover.startsWith("https://"), staleTime: Infinity, retry: false,
  });
  const picture = useRef<HTMLImageElement | null>(null);
  const [ready, setReady] = useState("");
  useEffect(() => {
    if (!data) return;
    let gone = false;
    const image = new Image();
    image.onload = () => { if (!gone) { picture.current = image; setReady(data); } };
    image.src = data;
    return () => { gone = true; };
  }, [data]);
  if (!ready || ready !== data || !fxAvailable()) return null;
  return <FxCanvas key={cover} className="profile-banner-artwork" scene={REEDED_COVER} texture={() => picture.current} pointer still={still} maxScale={1.25} />;
}
