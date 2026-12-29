import { useQuery } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { coverProtocolAvailable, coverProtocolUrl, coverQueryOptions, subscribeCoverProtocol } from "../coverQuery";

/** A large picture behind a header; fades in once it is there. */
export function HeroImage({ image, onError }: { image: string; onError?: () => void }) {
  const protocol = useSyncExternalStore(subscribeCoverProtocol, coverProtocolAvailable);
  const data = useQuery({ ...coverQueryOptions(image, "feature"), enabled: !protocol });
  const source = (protocol ? coverProtocolUrl(image, "feature") : undefined) ?? data.data;
  const [loaded, setLoaded] = useState<string>();
  if (!source) return null;
  return (
    <img
      className={loaded === source ? "hero-image is-loaded" : "hero-image"}
      src={source}
      alt=""
      draggable={false}
      decoding="async"
      onLoad={() => setLoaded(source)}
      onError={onError}
    />
  );
}
