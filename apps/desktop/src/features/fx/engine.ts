import { prefersLessMotion } from "../motion/motionLevel";
import { FRAGMENT_HEAD, VERTEX } from "./glsl";

export const DATA_SLOTS = 32;

export interface FxInput {
  // weit weg, wenn er woanders ist
  x: number; y: number;
  vx: number; vy: number;
  over: boolean; down: boolean;
  /** Width by height. */
  aspect: number;
}

// data kommt im shader als uData an
export interface FxSim {
  data: Float32Array;
  step(seconds: number, time: number, input: FxInput): void;
}

export interface FxScene {
  // vec4 paint(vec2 p), premultiplied, p geht über ±extent, y nach oben
  paint: string;
  extent: number;
  sim?: () => FxSim;
  // weiche, teure szenen: weniger pixel, weniger bilder
  maxScale?: number;
  fps?: number;
}

export interface FxOptions {
  scene: FxScene;
  seed?: number;
  /** Four free numbers for the shader. */
  params?: () => readonly [number, number, number, number];
  texture?: () => TexImageSource | null;
  pointer?: boolean;
  fps?: number;
  maxScale?: number;
  // nur ein bild, für kleine flächen
  still?: () => boolean;
  // neuer wert zeichnet auch ein standbild neu
  tint?: () => string;
}

interface Instance extends FxOptions {
  canvas: HTMLCanvasElement;
  out: CanvasRenderingContext2D;
  sim: FxSim | undefined;
  input: FxInput;
  width: number; height: number; scale: number;
  color: [number, number, number];
  visible: boolean;
  tinted: string | undefined;
  drawnAt: number; time: number; frames: number;
  image: TexImageSource | null;
  imageTexture: WebGLTexture | null;
}

interface Program { program: WebGLProgram; at: Record<string, WebGLUniformLocation | null> | null }
// übersetzen dauert, darum im hintergrund und nur wenige zugleich
const BUILDS_AT_ONCE = 4;
const UNIFORMS = ["uRes", "uExtent", "uT", "uPx", "uDark", "uSeed", "uAcc", "uParams", "uMouse", "uData", "uTex"];

const instances = new Set<Instance>();
const SHEET = 1024;
let sheet: OffscreenCanvas | undefined;
let gl: WebGL2RenderingContext | null | undefined;
let programs = new Map<string, Program | null>();
let parallel: { COMPLETION_STATUS_KHR: number } | null = null;
let building = 0;
let running = 0;
let dark = true;
let resize: ResizeObserver | undefined;
let sight: IntersectionObserver | undefined;

function context() {
  if (gl !== undefined) return gl;
  if (typeof WebGL2RenderingContext === "undefined" || typeof OffscreenCanvas === "undefined") return gl = null;
  const canvas = sheet = new OffscreenCanvas(SHEET, SHEET);
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); programs = new Map(); building = 0; });
  canvas.addEventListener("webglcontextrestored", () => {
    parallel = gl?.getExtension("KHR_parallel_shader_compile") ?? null;
    programs = new Map();
    for (const item of instances) { item.image = null; item.imageTexture = null; }
    gl?.bindVertexArray(gl.createVertexArray());
  });
  gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  gl?.bindVertexArray(gl.createVertexArray());
  parallel = gl?.getExtension("KHR_parallel_shader_compile") ?? null;
  return gl;
}

// null solange noch übersetzt wird
function compile(api: WebGL2RenderingContext, scene: FxScene): Program | null {
  const known = programs.get(scene.paint);
  if (known === undefined) {
    if (building >= BUILDS_AT_ONCE) return null;
    building++;
    const program = api.createProgram();
    for (const [type, source] of [[api.VERTEX_SHADER, VERTEX],
      [api.FRAGMENT_SHADER, `${FRAGMENT_HEAD}${scene.paint}\nvoid main(){ o = clamp(paint(vPos), 0., 1.); o.rgb = min(o.rgb, vec3(o.a)); }`]] as const) {
      const shader = api.createShader(type)!;
      api.shaderSource(shader, source);
      api.compileShader(shader);
      api.attachShader(program, shader);
      api.deleteShader(shader);
    }
    api.linkProgram(program);
    programs.set(scene.paint, { program, at: null });
    return null;
  }
  if (!known || known.at) return known;
  if (parallel && !api.getProgramParameter(known.program, parallel.COMPLETION_STATUS_KHR)) return null;
  building--;
  if (!api.getProgramParameter(known.program, api.LINK_STATUS)) {
    if (!api.isContextLost()) console.error("fx", api.getAttachedShaders(known.program)?.map((shader) => api.getShaderInfoLog(shader)).join(""));
    programs.set(scene.paint, null);
    return null;
  }
  known.at = Object.fromEntries(UNIFORMS.map((name) => [name, api.getUniformLocation(known.program, name)]));
  return known;
}

export const fxAvailable = () => context() !== null;

let probe: CanvasRenderingContext2D | null = null;
const colors = new Map<string, [number, number, number]>();
export function readColor(css: string): [number, number, number] {
  const known = colors.get(css);
  if (known) return known;
  probe ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  if (!probe) return [.49, .78, 1];
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = css;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  const made: [number, number, number] = [r! / 255, g! / 255, b! / 255];
  if (colors.size > 200) colors.clear();
  colors.set(css, made);
  return made;
}

function measure(item: Instance) {
  const scale = Math.min(item.maxScale ?? 2, item.scene.maxScale ?? 2, window.devicePixelRatio || 1);
  const width = Math.round(item.canvas.clientWidth * scale);
  const height = Math.round(item.canvas.clientHeight * scale);
  if (width === item.width && height === item.height) return;
  item.width = item.canvas.width = width;
  item.height = item.canvas.height = height;
  item.scale = scale;
  item.input.aspect = height ? width / height : 1;
  item.drawnAt = -1;
}

interface Placed { item: Instance; x: number; y: number }

// alles auf gemeinsame blätter, einzeln kopieren war viel zu langsam
function drawAll(api: WebGL2RenderingContext, due: Instance[]) {
  due.sort((a, b) => b.height - a.height);
  let placed: Placed[] = [];
  let x = 0, y = 0, row = 0;
  const flush = () => {
    if (!placed.length || !sheet) return;
    const picture = sheet.transferToImageBitmap();
    for (const { item, x: left, y: top } of placed) {
      item.out.clearRect(0, 0, item.width, item.height);
      item.out.drawImage(picture, left, top, item.width, item.height, 0, 0, item.width, item.height);
      if (!item.canvas.dataset.ready) item.canvas.dataset.ready = "true";
    }
    picture.close();
    placed = [];
    x = y = row = 0;
  };
  for (const item of due) {
    const { width, height } = item;
    if (width > sheet!.width || height > sheet!.height) {
      flush();
      sheet!.width = Math.max(sheet!.width, width);
      sheet!.height = Math.max(sheet!.height, height);
    }
    if (x + width > sheet!.width) { x = 0; y += row; row = 0; }
    if (y + height > sheet!.height) flush();
    if (draw(api, item, x, sheet!.height - y - height)) placed.push({ item, x, y });
    x += width;
    row = Math.max(row, height);
  }
  flush();
}

function draw(api: WebGL2RenderingContext, item: Instance, left: number, bottom: number): boolean {
  const { width, height, scene } = item;
  const made = compile(api, scene);
  if (!made?.at) { item.drawnAt = -1; return false; }
  if (item.frames++ % 24 === 0) item.color = readColor(getComputedStyle(item.canvas).color);
  const { at } = made;
  api.viewport(left, bottom, width, height);
  api.enable(api.SCISSOR_TEST);
  api.scissor(left, bottom, width, height);
  api.clearColor(0, 0, 0, 0);
  api.clear(api.COLOR_BUFFER_BIT);
  api.useProgram(made.program);
  api.uniform2f(at.uRes!, width, height);
  api.uniform1f(at.uExtent!, scene.extent);
  api.uniform1f(at.uPx!, height / 2 / scene.extent);
  api.uniform1f(at.uT!, item.time);
  api.uniform1f(at.uDark!, dark ? 1 : 0);
  api.uniform1f(at.uSeed!, item.seed ?? 0);
  api.uniform3f(at.uAcc!, ...item.color);
  api.uniform4f(at.uParams!, ...(item.params?.() ?? [0, 0, 0, 0] as const));
  api.uniform2f(at.uMouse!, item.input.over ? item.input.x : 99, item.input.over ? item.input.y : 99);
  if (item.sim) api.uniform4fv(at.uData!, item.sim.data);
  if (item.texture) {
    const image = item.texture();
    api.activeTexture(api.TEXTURE0);
    item.imageTexture ??= api.createTexture();
    api.bindTexture(api.TEXTURE_2D, item.imageTexture);
    if (image && image !== item.image) {
      api.pixelStorei(api.UNPACK_FLIP_Y_WEBGL, true);
      api.texImage2D(api.TEXTURE_2D, 0, api.RGBA, api.RGBA, api.UNSIGNED_BYTE, image);
      api.texParameteri(api.TEXTURE_2D, api.TEXTURE_WRAP_S, api.CLAMP_TO_EDGE);
      api.texParameteri(api.TEXTURE_2D, api.TEXTURE_WRAP_T, api.CLAMP_TO_EDGE);
      api.texParameteri(api.TEXTURE_2D, api.TEXTURE_MAG_FILTER, api.LINEAR);
      api.texParameteri(api.TEXTURE_2D, api.TEXTURE_MIN_FILTER, api.LINEAR_MIPMAP_LINEAR);
      api.generateMipmap(api.TEXTURE_2D);
      item.image = image;
    }
    api.uniform1i(at.uTex!, 0);
    if (!item.image) return false;
  }
  api.drawArrays(api.TRIANGLES, 0, 3);
  return true;
}

function advance(item: Instance, seconds: number) {
  // kleine schritte, sonst fliegt die physik auseinander
  const steps = Math.min(6, Math.max(1, Math.ceil(seconds / .009)));
  for (let index = 0; index < steps; index++) {
    item.time += seconds / steps;
    item.sim?.step(seconds / steps, item.time, item.input);
  }
  item.input.vx *= Math.exp(-seconds * 9);
  item.input.vy *= Math.exp(-seconds * 9);
}

const idle = () => document.hidden || document.documentElement.hasAttribute("data-window-idle");

function loop(now: number) {
  running = 0;
  const api = context();
  if (!api || api.isContextLost()) { if (instances.size) running = requestAnimationFrame(loop); return; }
  const still = prefersLessMotion();
  const due: Instance[] = [];
  if (!idle()) for (const item of instances) {
    if (!item.visible || !item.width || !item.height) continue;
    const tint = item.tint?.();
    if (tint !== item.tinted) { item.tinted = tint; item.frames = 0; item.drawnAt = -1; }
    const first = item.drawnAt < 0;
    if ((still || item.still?.()) && !first && !(item.texture && !item.image)) continue;
    if (first) {
      if (!item.time) for (let index = 0; index < 90; index++) advance(item, .03);
    } else {
      const gap = (now - item.drawnAt) / 1000;
      if (gap < 1 / Math.min(item.fps ?? 60, item.scene.fps ?? 60) - .004) continue;
      advance(item, Math.min(.05, gap));
    }
    item.drawnAt = now;
    due.push(item);
  }
  if (due.length) drawAll(api, due);
  if (instances.size) running = requestAnimationFrame(loop);
}

function readTheme() {
  const next = getComputedStyle(document.documentElement).colorScheme !== "light";
  if (next !== dark) { dark = next; for (const item of instances) item.drawnAt = -1; }
}

export function attachFx(canvas: HTMLCanvasElement, options: FxOptions): (() => void) | undefined {
  if (!context()) return undefined;
  const out = canvas.getContext("2d");
  if (!out) return undefined;
  const item: Instance = { ...options, canvas, out, sim: options.scene.sim?.(), width: 0, height: 0, scale: 1, color: [.5, .5, .5], visible: true,
    tinted: options.tint?.(), drawnAt: -1, time: 0, frames: 0, image: null, imageTexture: null, input: { x: 99, y: 99, vx: 0, vy: 0, over: false, down: false, aspect: 1 } };
  resize ??= new ResizeObserver((entries) => { for (const { target } of entries) for (const one of instances) if (one.canvas === target) measure(one); });
  sight ??= new IntersectionObserver((entries) => { for (const { target, isIntersecting } of entries) for (const one of instances) if (one.canvas === target) one.visible = isIntersecting; }, { rootMargin: "40px" });
  instances.add(item);
  measure(item);
  resize.observe(canvas);
  sight.observe(canvas);
  readTheme();
  let movedAt = 0;
  const move = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const { input } = item;
    const unit = options.scene.extent / (box.height / 2);
    const x = (event.clientX - box.left - box.width / 2) * unit;
    const y = -(event.clientY - box.top - box.height / 2) * unit;
    const over = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    const seconds = Math.max(.004, (event.timeStamp - movedAt) / 1000);
    if (over && input.over && seconds < .2) {
      input.vx = Math.max(-12, Math.min(12, (x - input.x) / seconds));
      input.vy = Math.max(-12, Math.min(12, (y - input.y) / seconds));
    }
    movedAt = event.timeStamp;
    Object.assign(input, { x, y, over, down: over && event.buttons > 0 });
  };
  if (options.pointer) window.addEventListener("pointermove", move, { passive: true });
  if (!running) running = requestAnimationFrame(loop);
  return () => {
    instances.delete(item);
    resize?.unobserve(canvas);
    sight?.unobserve(canvas);
    window.removeEventListener("pointermove", move);
    if (item.imageTexture) gl?.deleteTexture(item.imageTexture);
  };
}

if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
  new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style", "class", "data-motion"] });
}
