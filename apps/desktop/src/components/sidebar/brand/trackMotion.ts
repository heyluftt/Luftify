const STOPS = 100;
const REST = 14;
/** percent of the lap one trail piece covers */
const PIECE = 2;
export const TRAIL_PIECES = [1, 2, 3, 4].map((piece) => (piece * PIECE) / 100);

export interface TrackMotion { ride: string; trail: string; rest: string; pieceLength: number }

const known = new Map<string, TrackMotion>();
let sheet: CSSStyleSheet | undefined;

const units = (value: number) => `${(value / 0.64).toFixed(3)}cqw`;

function keyframes(name: string, transform: (percent: number) => string) {
  if (!sheet) document.adoptedStyleSheets.push(sheet = new CSSStyleSheet());
  const stops = Array.from({ length: STOPS + 1 }, (_, i) => `${(i / STOPS) * 100}% { transform: ${transform((i / STOPS) * 100)}; }`);
  sheet.insertRule(`@keyframes ${name} { ${stops.join(" ")} }`);
  return name;
}

// offset-path would repaint every frame
export function trackMotion(d: string): TrackMotion | undefined {
  const cached = known.get(d);
  if (cached) return cached;
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  if (!path.getPointAtLength) return undefined;
  path.setAttribute("d", d);
  const length = path.getTotalLength();
  const pieceLength = (length * PIECE) / 100;
  const at = (percent: number) => path.getPointAtLength((length * (percent % 100)) / 100);
  const place = ({ x, y }: DOMPoint) => `translate(${units(x)}, ${units(y)})`;
  let turn = 0;
  const motion = {
    ride: keyframes(`brand-ride-${known.size}`, (percent) => place(at(percent))),
    trail: keyframes(`brand-trail-${known.size}`, (percent) => {
      const from = at(percent);
      const to = at(percent + PIECE);
      const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
      turn = angle + Math.round((turn - angle) / 360) * 360;
      return `${place(from)} rotate(${turn.toFixed(2)}deg) scaleX(${(Math.hypot(to.x - from.x, to.y - from.y) / pieceLength).toFixed(3)})`;
    }),
    rest: place(at(REST)),
    pieceLength,
  };
  known.set(d, motion);
  return motion;
}
