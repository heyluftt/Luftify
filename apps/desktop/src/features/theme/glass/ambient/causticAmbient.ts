import { ambientAlpha, frameAroundBox, readAmbientLevels, runAmbientLoop } from "../../../lyrics/selfDrawnAmbient";
import type { GlassAmbientRef } from "./glassAmbientState";

/** longest side of the picture in px; the browser scales it up soft */
const DETAIL = 330;
const WAVES: Array<[number, number, number, number]> = [
  // angle, wavelength in covers, height, speed
  [0.35, 0.4, 1, 0.5],
  [1.05, 0.31, 0.85, -0.62],
  [2.3, 0.25, 0.7, 0.74],
  [2.9, 0.19, 0.55, -0.9],
  [1.7, 0.13, 0.36, 1.2],
];
/** each colour bends a little differently, like in real glass */
const BEND = [0.8, 0.93, 1.07, 1.2];
/** bends the wave fronts so they never line up into a grid */
const WARP = [2.4, -1.9, 3.1, -2.6, 1.5];

// kaustik: wo die fläche licht bündelt, wird es hell
export function startCausticAmbient(canvas: HTMLCanvasElement, state: GlassAmbientRef, still: boolean): () => void {
  const context = canvas.getContext("2d");
  if (!context) return () => undefined;
  let time = 0;
  let punch = 0;
  let ring = 9;
  let lastBeat = 0;
  let focus = 0.9;
  let image: ImageData | undefined;
  let mask = new Float32Array(0);
  let across = new Float32Array(0);
  let down = new Float32Array(0);
  let warpX = new Float32Array(0);
  let warpY = new Float32Array(0);
  let key = "";

  const draw = (seconds: number, now: number) => {
    const { reach, strength, playing, colors } = state.current;
    const box = canvas.parentElement;
    const longest = Math.max(box?.clientWidth ?? 0, box?.clientHeight ?? 0) * (1 + 2 * reach);
    if (!longest) return;
    const frame = frameAroundBox(canvas, reach, DETAIL / (longest * (window.devicePixelRatio || 1)));
    if (!frame) return;
    const { width, height, pad, coverWidth, coverHeight } = frame;
    const cover = Math.max(coverWidth, coverHeight);
    const levels = readAmbientLevels(state.current.sink, playing, now);
    if (playing) time += seconds * (levels.live ? 0.7 + levels.energy * 1.5 : 1);
    if (levels.beat > 0.32 && lastBeat <= 0.32) { punch = Math.min(1, 0.5 + levels.beat); ring = 0; }
    lastBeat = levels.beat;
    punch = Math.max(0, punch - seconds * 2.2);
    ring += seconds * 1.5;
    const wanted = levels.live ? 0.66 + levels.bass * 0.6 + levels.mid * 0.2 : 0.9 + 0.1 * Math.sin(time * 0.29);
    focus += (wanted - focus) * (still ? 1 : Math.min(1, seconds * 6));
    const fine = levels.live ? 0.3 + levels.high * 1.3 : 0.6;

    if (key !== `${width}|${height}|${pad}`) {
      key = `${width}|${height}|${pad}`;
      image = context.createImageData(width, height);
      mask = new Float32Array(width * height);
      across = new Float32Array(width * WAVES.length);
      down = new Float32Array(height * WAVES.length);
      warpX = new Float32Array(width);
      warpY = new Float32Array(height);
      const halfWidth = coverWidth / 2;
      const halfHeight = coverHeight / 2;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const dx = Math.max(0, Math.abs(x - width / 2) - halfWidth * 0.9);
          const dy = Math.max(0, Math.abs(y - height / 2) - halfHeight * 0.9);
          const away = Math.min(1, Math.hypot(dx, dy) / (pad + Math.min(halfWidth, halfHeight) * 0.1));
          mask[y * width + x] = (1 - away) ** 2.1;
        }
      }
      WAVES.forEach(([angle, wavelength], wave) => {
        const k = (Math.PI * 2) / (wavelength * cover);
        for (let x = 0; x < width; x++) across[wave * width + x] = Math.cos(angle) * k * x;
        for (let y = 0; y < height; y++) down[wave * height + y] = Math.sin(angle) * k * y;
      });
    }
    if (!image) return;

    const data = image.data;
    const count = WAVES.length;
    const xx = new Float32Array(count);
    const xy = new Float32Array(count);
    const yy = new Float32Array(count);
    const phase = new Float32Array(count);
    WAVES.forEach(([angle, , tall, speed], wave) => {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const weight = tall * (wave === count - 1 ? fine : 1);
      xx[wave] = c * c * weight;
      xy[wave] = c * s * weight;
      yy[wave] = s * s * weight;
      phase[wave] = time * speed;
    });
    const slow = (Math.PI * 2) / (cover * 0.9);
    for (let x = 0; x < width; x++) warpX[x] = Math.sin(x * slow + time * 0.21) + 0.6 * Math.sin(x * slow * 2.3 - time * 0.13);
    for (let y = 0; y < height; y++) warpY[y] = Math.cos(y * slow * 1.2 - time * 0.17) + 0.6 * Math.sin(y * slow * 1.9 + time * 0.11);
    const gain = ambientAlpha(strength) * (playing ? 1 : 0.55);
    const ringAt = ring * (pad + cover / 2);
    const ringWide = cover * 0.09;
    const cx = width / 2;
    const cy = height / 2;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const at = y * width + x;
        const shade = mask[at]!;
        const pixel = at * 4;
        if (shade < 0.004) { data[pixel + 3] = 0; continue; }
        const warp = warpX[x]! * warpY[y]!;
        let hxx = 0;
        let hxy = 0;
        let hyy = 0;
        for (let wave = 0; wave < count; wave++) {
          const swing = Math.sin(across[wave * width + x]! + down[wave * height + y]! + phase[wave]! + WARP[wave]! * warp);
          hxx += xx[wave]! * swing;
          hxy += xy[wave]! * swing;
          hyy += yy[wave]! * swing;
        }
        let depth = focus;
        if (punch > 0.02) {
          const off = (Math.hypot(x - cx, y - cy) - ringAt) / ringWide;
          depth += punch * 0.5 * Math.exp(-off * off);
        }
        let red = 0;
        let green = 0;
        let blue = 0;
        let total = 0;
        for (let band = 0; band < 4; band++) {
          const d = depth * BEND[band]!;
          const spreadOut = Math.abs((1 - d * hxx) * (1 - d * hyy) - d * d * hxy * hxy);
          const light = Math.min(3.4, 0.22 / (spreadOut + 0.05));
          const color = colors[band]!;
          const weight = light * light;
          red += color[0] * weight;
          green += color[1] * weight;
          blue += color[2] * weight;
          total += light;
        }
        const bright = total / 4;
        const peak = Math.max(red, green, blue, 1);
        const lift = Math.min(1, bright / 2.4);
        data[pixel] = (red / peak) * 255 * (1 - lift * 0.18) + 255 * lift * 0.18;
        data[pixel + 1] = (green / peak) * 255 * (1 - lift * 0.18) + 255 * lift * 0.18;
        data[pixel + 2] = (blue / peak) * 255 * (1 - lift * 0.18) + 255 * lift * 0.18;
        data[pixel + 3] = Math.min(255, 255 * shade * gain * Math.max(0.03, (bright - 0.32) * 0.72));
      }
    }
    context.putImageData(image, 0, 0);
  };

  return runAmbientLoop(draw, still, { box: canvas.parentElement, frameMs: 30, awake: () => state.current.playing });
}
