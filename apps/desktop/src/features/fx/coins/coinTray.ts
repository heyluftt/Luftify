import { DATA_SLOTS, type FxScene, type FxSim } from "../engine";
import { COIN } from "./coinScene";

interface TrayCoin { x: number; y: number; vx: number; vy: number; a: number; va: number; lean: number; vl: number; icon: number; tier: number }
export interface CoinTray { sim: () => FxSim; coins: TrayCoin[]; radius: number }

export function coinTray(items: readonly { icon: number; tier: number }[], radius: number): CoinTray {
  const coins: TrayCoin[] = items.slice(0, DATA_SLOTS).map((item, index) => ({ ...item, x: ((index * 7) % 9 - 4) / 4.6, y: 1.3 + index * .42, vx: 0, vy: 0, a: (index * 1.7) % 1.2 - .6, va: 0, lean: 0, vl: 0 }));
  const data = new Float32Array(DATA_SLOTS * 4);
  let placed = false;
  let held: TrayCoin | undefined;
  const step: FxSim["step"] = (dt, _time, input) => {
    const wall = input.aspect - radius;
    if (!placed && input.aspect > 1.2) { placed = true; for (const coin of coins) coin.x *= wall; }
    if (!input.down || !input.over) held = undefined;
    else held ??= coins.find((coin) => Math.hypot(coin.x - input.x, coin.y - input.y) < radius);
    for (const coin of coins) {
      coin.vy -= 7.5 * dt;
      if (coin === held) { coin.vx = (input.x - coin.x) * 16; coin.vy = (input.y - coin.y) * 16; }
      else if (input.over) {
        const dx = coin.x - input.x, dy = coin.y - input.y;
        const near = Math.exp(-(dx * dx + dy * dy) / (radius * radius * 1.8));
        coin.vx += input.vx * near * dt * 22;
        coin.vy += (input.vy * 22 + Math.abs(input.vx) * 9) * near * dt;
      }
      const speed = Math.hypot(coin.vx, coin.vy);
      if (speed > 9) { coin.vx *= 9 / speed; coin.vy *= 9 / speed; }
      coin.x += coin.vx * dt;
      coin.y += coin.vy * dt;
      if (coin.y < radius - 1) {
        coin.y = radius - 1;
        coin.va += (-coin.vx / radius - coin.va) * Math.min(1, dt * 14);
        if (coin.vy < 0) coin.vy *= coin.vy < -.6 ? -.38 : 0;
        coin.vx *= 1 - .9 * dt;
      }
      if (Math.abs(coin.x) > wall) { coin.x = Math.sign(coin.x) * wall; coin.vx *= -.45; }
      coin.va *= 1 - 1.4 * dt;
      coin.a += coin.va * dt;
      // rollt langsam zurück in die aufrechte
      if (speed < .35) coin.a -= Math.sin(coin.a) * 1.1 * dt;
      coin.vl += (-coin.lean * 40 - coin.vl * 4 + coin.vx * 5) * dt;
      coin.lean += coin.vl * dt;
    }
    for (let pass = 0; pass < 5; pass++) for (let a = 0; a < coins.length; a++) for (let b = a + 1; b < coins.length; b++) {
      const one = coins[a]!, two = coins[b]!;
      const dx = two.x - one.x, dy = two.y - one.y, gap = Math.hypot(dx, dy) || .001;
      if (gap >= radius * 2) continue;
      const nx = dx / gap, ny = dy / gap, fix = (radius * 2 - gap) / 2;
      one.x -= nx * fix; one.y -= ny * fix; two.x += nx * fix; two.y += ny * fix;
      const closing = (one.vx - two.vx) * nx + (one.vy - two.vy) * ny;
      if (closing > 0) {
        const hit = closing * (closing > .5 ? .72 : .5);
        one.vx -= hit * nx; one.vy -= hit * ny; two.vx += hit * nx; two.vy += hit * ny;
        const slip = ((one.vx - two.vx) * -ny + (one.vy - two.vy) * nx) * .12 / radius;
        one.va -= slip; two.va -= slip;
      }
    }
    for (const coin of coins) { coin.x = Math.max(-wall, Math.min(wall, coin.x)); coin.y = Math.max(radius - 1, coin.y); }
    for (let index = 0; index < DATA_SLOTS; index++) {
      const coin = coins[index];
      data.set(coin ? [coin.x, coin.y, coin.a + Math.round(coin.lean * 30) * 10, coin.icon + coin.tier * 64] : [99, 99, 0, 0], index * 4);
    }
  };
  return { coins, radius, sim: () => ({ data, step }) };
}

export const trayScene = (tray: CoinTray): FxScene => ({ extent: 1, sim: tray.sim, paint: `${COIN}
vec4 paint(vec2 p){ vec4 c = vec4(0), sh = vec4(0); const float R = ${tray.radius.toFixed(3)};
  for (int i = 0; i < 32; i++) { vec4 d = uData[i]; vec2 v = (p - d.xy) / R; float l = length(v); if (l > 1.5) continue; sh.a = max(sh.a, smoothstep(1.25, .7, length(v + vec2(-.06, .16))) * .32); if (l > .95 || c.a > .99) continue;
    float lean = floor(d.z / 10. + .5) / 30., roll = d.z - floor(d.z / 10. + .5) * 10.; c = over(c, smoothCoin(v, mod(d.w, 64.), floor(d.w / 64.), vec2(lean, 0.), -roll, uPx * R)); }
  return over(c, sh); }` });
