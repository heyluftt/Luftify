import { ambientAlpha, frameAroundBox, readAmbientLevels, runAmbientLoop } from "../../../lyrics/selfDrawnAmbient";
import type { GlassAmbientRef } from "./glassAmbientState";

const SHAFTS = 46;

/** light leaves the cover's edge white and splits into the cover's colours on the way out */
export function startSpectrumAmbient(canvas: HTMLCanvasElement, state: GlassAmbientRef, still: boolean): () => void {
  const context = canvas.getContext("2d");
  if (!context) return () => undefined;
  const lengths = new Float32Array(SHAFTS).fill(0.4);
  let time = 0;
  let punch = 0;
  let lastBeat = 0;
  let spread = 0.09;

  const draw = (seconds: number, now: number) => {
    const { reach, strength, playing, colors } = state.current;
    const frame = frameAroundBox(canvas, reach);
    if (!frame) return;
    const { dpr, width, height, pad } = frame;
    const cx = width / 2;
    const cy = height / 2;
    const a = frame.coverWidth / 2;
    const b = frame.coverHeight / 2;
    const levels = readAmbientLevels(state.current.sink, playing, now);
    if (playing) time += seconds * (levels.live ? 1 + levels.energy * 0.8 : 1);
    if (levels.beat > 0.32 && lastBeat <= 0.32) punch = Math.min(1, 0.45 + levels.beat);
    lastBeat = levels.beat;
    punch = Math.max(0, punch - seconds * 2.6);
    const ease = still ? 1 : Math.min(1, seconds * 7);
    const wanted = levels.live ? 0.05 + levels.bass * 0.1 + punch * 0.06 : 0.085 + 0.03 * Math.sin(time * 0.37);
    spread += (wanted - spread) * ease;

    const edge = (angle: number): [number, number] => {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const far = 0.93 * Math.min(a / Math.max(0.0001, Math.abs(c)), b / Math.max(0.0001, Math.abs(s)));
      return [cx + c * far, cy + s * far];
    };

    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = "lighter";
    const alpha = ambientAlpha(strength) * (playing ? 1 : 0.6);
    const turn = time * 0.035;
    const bands = [levels.bass, levels.mid, levels.high];

    for (let index = 0; index < SHAFTS; index++) {
      const angle = (index / SHAFTS) * Math.PI * 2 + turn + 0.11 * Math.sin(index * 5.3);
      const drift = 0.5 + 0.3 * Math.sin(time * 0.43 + index * 2.4) + 0.2 * Math.sin(time * 0.71 - index * 1.3);
      const target = levels.live
        ? 0.2 + 0.62 * Math.min(1, bands[index % 3]! * 1.25) + 0.14 * drift + punch * 0.22
        : playing ? 0.3 + 0.5 * drift : 0.22 + 0.2 * drift;
      lengths[index]! += (Math.min(1, target) - lengths[index]!) * ease;
      const length = pad * 0.96 * lengths[index]!;
      const [x, y] = edge(angle);
      const out = angle;
      const half = 0.026 + 0.016 * Math.sin(index * 3.7);

      for (let band = 0; band < 4; band++) {
        const [r, g, bl] = colors[band]!;
        const direction = out + (band - 1.5) * spread;
        const tx = x + Math.cos(direction) * length;
        const ty = y + Math.sin(direction) * length;
        const gradient = context.createLinearGradient(x, y, tx, ty);
        gradient.addColorStop(0, `rgb(${r} ${g} ${bl} / ${0.62 * alpha})`);
        gradient.addColorStop(0.45, `rgb(${r} ${g} ${bl} / ${0.42 * alpha})`);
        gradient.addColorStop(1, `rgb(${r} ${g} ${bl} / 0)`);
        context.fillStyle = gradient;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(direction - half) * length, y + Math.sin(direction - half) * length);
        context.lineTo(x + Math.cos(direction + half) * length, y + Math.sin(direction + half) * length);
        context.closePath();
        context.fill();
      }
    }

    // the rim catches the light
    const rim = context.createConicGradient(turn * 3, cx, cy);
    colors.forEach(([r, g, bl], index) => rim.addColorStop(index / 4, `rgb(${r} ${g} ${bl})`));
    rim.addColorStop(1, `rgb(${colors[0][0]} ${colors[0][1]} ${colors[0][2]})`);
    context.beginPath();
    context.roundRect(cx - a, cy - b, a * 2, b * 2, Math.min(a, b) * 0.12);
    context.globalAlpha = Math.min(1, alpha * (0.5 + punch * 0.5));
    context.strokeStyle = rim;
    context.lineWidth = (5 + punch * 5) * dpr;
    context.stroke();
    context.globalAlpha = 1;
    context.globalCompositeOperation = "source-over";
  };

  return runAmbientLoop(draw, still, { box: canvas.parentElement, awake: () => state.current.playing });
}
