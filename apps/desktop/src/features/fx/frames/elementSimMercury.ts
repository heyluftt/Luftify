import type { FxSim } from "../engine";
import { TAU, flick, slots, wrap } from "./simTools";

const NODES = 40;
const DROPS = 6;
const SIZES = [.25, .14, .20, .12, .23, .15, .18, .13, .215, .145];
// 0-39 film rundum, dann lose tropfen, dann die trägen perlen
export function mercury(): FxSim {
  const data = slots();
  const high = data.subarray(0, NODES);
  const speed = new Float32Array(NODES);
  const drops = Array.from({ length: DROPS }, (_, index) => ({ a: 0, va: 0, out: 0, vo: 0, r: .05 + index * .011, loose: false }));
  const beads = SIZES.map((size, index) => ({ a: index / SIZES.length * TAU + Math.sin(index * 5) * .25, va: 0, size, wob: 0, vw: 0 }));
  let splash = 2.2, kick = 3.4, drive = 0;
  const hit = (angle: number, power: number) => {
    for (let node = 0; node < NODES; node++) { const apart = wrap(node / NODES * TAU - angle); speed[node]! += power * Math.exp(-apart * apart * 14); }
    for (const bead of beads) { const apart = wrap(bead.a - angle); bead.vw += power * 2.4 * Math.exp(-apart * apart * 9); }
  };
  return { data, step(dt, time, input) {
    if (time > kick) { kick = time + 4 + Math.random() * 4; drive = (Math.random() > .5 ? 1 : -1) * (3.4 + Math.random() * 2.4); }
    drive *= Math.exp(-dt * 1.3);
    const down = -Math.PI / 2 + Math.sin(time * .31) * 1.1 + Math.sin(time * .127 - .5) * 1.5;
    for (let index = 0; index < beads.length; index++) {
      const bead = beads[index]!;
      let pull = -Math.sin(bead.a - down) * .22 - Math.sin((bead.a - down * .5) * 3) * 1.15 + drive * (.6 + bead.size * 3) + flick(bead.a, input) * 7;
      for (const other of beads) {
        if (other === bead) continue;
        const apart = wrap(bead.a - other.a), room = (bead.size + other.size) * .74;
        if (Math.abs(apart) < room) pull += Math.sign(apart || 1) * (room - Math.abs(apart)) * 46;
        else if (Math.abs(apart) < room * 1.5) pull -= Math.sign(apart) * 1.5;
      }
      bead.va += (pull - bead.va * 1.5) * dt;
      bead.a += bead.va * dt;
      bead.vw += (-bead.wob * 150 - bead.vw * 3.2 + bead.va * Math.sin(time * 9 + index * 2) * 2.2) * dt;
      bead.wob += bead.vw * dt;
      const size = bead.size * (1 + Math.max(-.22, Math.min(.28, bead.wob))), out = .972 + size * .50;
      data.set([Math.cos(bead.a) * out, Math.sin(bead.a) * out, size, 0], (16 + index) * 4);
    }
    let before = high[NODES - 1]!;
    const start = high[0]!;
    for (let node = 0; node < NODES; node++) {
      const here = high[node]!, after = node === NODES - 1 ? start : high[node + 1]!, angle = node / NODES * TAU;
      const rest = .062 + Math.sin(angle * 5 - time * 2.1) * .012 + Math.sin(angle * 3 + time * 1.3) * .010;
      speed[node]! += ((before + after - 2 * here) * 170 + (rest - here) * 40 - speed[node]! * 1.7) * dt;
      before = here;
    }
    for (let node = 0; node < NODES; node++) high[node] = Math.max(.008, Math.min(.22, high[node]! + speed[node]! * dt));
    if (time > splash) {
      splash = time + (Math.random() < .4 ? .14 : 1.1 + Math.random() * 2);
      const drop = drops[Math.floor(Math.random() * DROPS)]!, bead = beads[Math.floor(Math.random() * beads.length)]!;
      if (!drop.loose) {
        Object.assign(drop, { loose: true, a: bead.a, va: bead.va * .8 + (Math.random() - .5) * 1.2, out: 1.04 + bead.size, vo: 1 + Math.random() * .35 });
        hit(drop.a, 1);
      }
    }
    for (let index = 0; index < DROPS; index++) {
      const drop = drops[index]!, at = (10 + index) * 4;
      if (drop.loose) {
        drop.vo -= 1.5 * dt;
        drop.out = Math.min(1.53 - drop.r, drop.out + drop.vo * dt);
        drop.a += drop.va * dt;
        if (drop.out < 1.02 && drop.vo < 0) { drop.loose = false; hit(drop.a, -1.3); }
      }
      data[at] = drop.loose ? Math.cos(drop.a) * drop.out : 9;
      data[at + 1] = drop.loose ? Math.sin(drop.a) * drop.out : 9;
      data[at + 2] = drop.r;
    }
  } };
}
