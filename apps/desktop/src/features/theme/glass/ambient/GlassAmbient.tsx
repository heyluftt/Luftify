import { useEffect, useRef } from "react";
import type { LyricsVisualSettings } from "../../../../types/tauri";
import type { VisualizerFrameSink } from "../../../lyrics/useAmbientVisualizer";
import { useLessMotion } from "../../../motion/motionLevel";
import { useArtworkPalette } from "../../useCoverTint";
import { startCausticAmbient } from "./causticAmbient";
import { asSpectrum, GLASS_LIGHT, toRgb, type GlassAmbientRef, type GlassAmbientState } from "./glassAmbientState";
import { startSpectrumAmbient } from "./spectrumAmbient";

const DULL = 0.12;

/** Lichtkranz slot = Spektrum, Ruhige Wellen slot = Lichtspiel */
export function GlassAmbient({ image, playing, settings, sink }: {
  image: string | undefined;
  playing: boolean;
  settings: LyricsVisualSettings;
  sink: VisualizerFrameSink;
}) {
  const caustics = settings.mode === "waves";
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useLessMotion();
  const palette = useArtworkPalette(image);
  const spread = settings.spreadPercent / 100;
  const reach = caustics ? 0.42 + spread * 0.4 : 0.36 + spread * 0.4;
  const own = palette && palette.vividness >= DULL ? palette.pigments : [];
  const names = GLASS_LIGHT.map((fallback, index) => (own.length ? own[index % own.length]! : fallback));
  const signature = names.join("|");
  const state = useRef<GlassAmbientState | null>(null);
  const colors = asSpectrum(names.map(toRgb));
  state.current = { sink, playing, reach, strength: settings.colorStrengthPercent / 100, colors };

  const redraw = still ? `${signature}|${reach}|${settings.colorStrengthPercent}|${playing}` : "";

  useEffect(() => {
    const element = canvas.current;
    if (!element || !state.current) return;
    return (caustics ? startCausticAmbient : startSpectrumAmbient)(element, state as GlassAmbientRef, still);
  }, [caustics, still, redraw]);

  return <canvas ref={canvas} className={caustics ? "glass-ambient is-caustics" : "glass-ambient is-spectrum"} />;
}
