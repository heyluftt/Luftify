import { useEffect, useRef, useState, type PointerEvent } from "react";
import { prefersLessMotion } from "../motion/motionLevel";
import { recapAmount, recapCount } from "./recapFormat";
import { POSTER_HEIGHT, POSTER_WIDTH, preparePoster, type PosterInput } from "./recapPosterDraw";
import "../../styles/pages/recap-poster.css";

const GROW_MS = 1_700;
const TILT_DEG = 5;

export function RecapPoster({ recap, period, facts, look, coverData }: PosterInput) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    let frame = 0;
    let gone = false;
    void preparePoster({ recap, period, facts, look, coverData }).then((paint) => {
      if (gone) return;
      setReady(true);
      if (prefersLessMotion()) return paint(context, 1);
      let start: number | undefined;
      const step = (now: number) => {
        start ??= now;
        const progress = Math.min(1, (now - start) / GROW_MS);
        paint(context, progress);
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    return () => { gone = true; cancelAnimationFrame(frame); };
  }, [recap, period, facts, look, coverData]);

  const lean = (event: PointerEvent<HTMLDivElement>) => {
    if (prefersLessMotion()) return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--lean-y", `${((event.clientX - box.left) / box.width - 0.5) * TILT_DEG * 2}deg`);
    event.currentTarget.style.setProperty("--lean-x", `${((event.clientY - box.top) / box.height - 0.5) * -TILT_DEG * 2}deg`);
  };
  const rest = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.removeProperty("--lean-x");
    event.currentTarget.style.removeProperty("--lean-y");
  };

  const amount = recapAmount(recap.overview.totalListeningMs);
  const label = [`${period.title}: ${recapCount(amount.value)} ${amount.unit}`, recap.overview.topTracks[0]?.track.title, recap.overview.topArtists[0]?.creator.name]
    .filter(Boolean).join(", ");
  return <div className="recap-poster" data-ready={ready || undefined} onPointerMove={lean} onPointerLeave={rest}>
    <canvas ref={canvas} width={POSTER_WIDTH} height={POSTER_HEIGHT} role="img" aria-label={label} />
  </div>;
}
