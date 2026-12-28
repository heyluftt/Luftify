import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { prefetchCover } from "../../components/coverQuery";
import { featuredRecap } from "./recapPeriods";
import { useRecap, useRecapCatalog, useRecapPreviews } from "./useRecaps";
import { useRecapLook } from "./useRecapLook";

const START_AFTER_MS = 6_000;

export function RecapPrefetch() {
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setStarted(true), START_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return started ? <Warm /> : null;
}

function Warm() {
  const client = useQueryClient();
  const { periods, seen } = useRecapCatalog();
  const { previews } = useRecapPreviews(periods);
  const featured = featuredRecap(periods, seen);
  const covers = (featured && previews.get(featured.id)?.coverUris) ?? [];
  const key = covers.slice(0, 3).join("|");
  useRecapLook(covers[0]);
  useRecap(featured);
  useEffect(() => {
    if (!key) return;
    for (const cover of key.split("|")) void prefetchCover(client, cover, "large");
    void import("./RecapStory");
  }, [client, key]);
  return null;
}
