import { box, circle, polar, type Pen } from "../pen";
import { frame } from "../frame";

const FLAME = "M4,-86C8,-54 58,-34 58,20C58,58 32,82 0,82C-34,82 -58,56 -57,20C-56,-6 -40,-16 -37,-42C-24,-32 -18,-22 -15,-8C-2,-28 -8,-60 4,-86Z";
const TWIN = "M4,-86C8,-60 40,-46 52,-14C56,-26 55,-38 52,-52C74,-34 82,-4 78,22C74,60 40,82 0,82C-42,82 -76,58 -78,20C-80,-6 -70,-28 -52,-48C-54,-34 -50,-22 -42,-12C-38,-24 -34,-32 -36,-52C-22,-42 -16,-30 -12,-14C0,-32 -6,-60 4,-86Z";

const scaled = (d: string, s: number, y: number) => {
  let up = false;
  return d.replace(/-?\d+(\.\d+)?/g, (value) => { up = !up; return up ? String(Number(value) * s) : (Number(value) * s + y).toFixed(2); });
};

export function streak(pen: Pen, stage: number) {
  const top = stage === 4;
  const shape = stage > 2 ? TWIN : FLAME;
  frame(pen, shape, stage === 3 ? "#7a0b14" : "#ffb347");
  pen.steel(shape);
  pen.glass(shape, stage > 2 ? ["#ff4a2a", "#b3081f"] : ["#ff6a1f", "#d81420"], { rim: 0 });
  if (stage > 2) pen.glass(scaled(FLAME, .8, 14), ["#ff9a1f", "#ff4a12"], { rim: 3.4, lift: 1 });
  if (stage > 1) pen.glass(scaled(FLAME, stage > 2 ? .58 : .7, stage > 2 ? 28 : 21), ["#ffc72e", "#ff7a14"], { rim: 3.4, lift: 2 });
  if (stage !== 2 || !pen.small) pen.glass(scaled(FLAME, stage > 1 ? .36 : .56, stage > 1 ? 42 : 30), top ? ["#e8fbff", "#4fc3ff"] : ["#fff6cf", "#ffd23f"], { rim: 3.2, lift: 3 });
  if (stage > 2 && !pen.small) for (const side of [-1, 1]) pen.gem(side * 57, 26, 6, top ? "#aef0ff" : "#ffe08a");
}

const FEATHERS = [
  "M-34,-14C-52,-36 -74,-48 -98,-46C-96,-28 -84,-12 -42,4Z",
  "M-40,0C-60,-14 -78,-18 -94,-16C-90,2 -76,14 -44,16Z",
  "M-44,14C-58,8 -72,8 -84,10C-78,26 -64,32 -40,30Z",
] as const;
const mirrored = (d: string) => { let x = false; return d.replace(/-?\d+(\.\d+)?/g, (value) => { x = !x; return x ? String(-Number(value)) : value; }); };

export function marathon(pen: Pen) {
  const y = 18;
  const wings = FEATHERS.flatMap((one) => [one, mirrored(one)]);
  const shape = `${circle(0, y, 54)}${box(-13, -68, 26, 34, 6)}`;
  for (const wing of wings) pen.steel(wing, { line: 9 }, true);
  for (const [index, wing] of wings.entries()) pen.glass(wing, index < 2 ? ["#ffffff", "#cfe9e0"] : index < 4 ? "#a9ecd0" : "#4fd1a1", { rim: 3 });
  frame(pen, shape, "#063d2c");
  pen.steel(shape);
  pen.glass(box(-10, -66, 20, 13, 4), "#19b37c", { rim: 3 });
  pen.glass(circle(0, y, 51), ["#1fcf90", "#04714c"], { rim: 0 });
  pen.glass(circle(0, y, 36), ["#fffdf4", "#efe6cf"], { rim: 3.6, lift: 1 });
  pen.glass(`M0,${y}V${y - 36}A36,36 0 0 1 ${polar(0, y, 36, 30).join()}Z`, "#ff6b3d", { rim: pen.small ? 0 : 2, lift: 1 });
  if (!pen.small) for (let hour = 0; hour < 12; hour++) {
    const [ax, ay] = polar(0, y, hour % 3 ? 44.5 : 42, hour * 30), [bx, by] = polar(0, y, 47, hour * 30);
    pen.steel(`M${ax},${ay}L${bx},${by}`, { line: hour % 3 ? 2.6 : 4 });
  }
  const [hx, hy] = polar(0, y, 27, 30);
  pen.steel(`M0,${y}V${y - 28}M0,${y}L${hx},${hy}`, { line: pen.small ? 9 : 5, lift: 4 });
  pen.steel(circle(0, y, 6.5), { lift: 5 });
}

const POTS = ["#ff3b4e", "#ff9d1c", "#ffd92e", "#2fc46b", "#2a8cff", "#8a4bff"] as const;
const PALETTE = "M-10,-66C38,-72 80,-44 80,-4C80,26 56,34 38,30C24,27 14,34 18,48C22,64 6,72 -16,70C-56,66 -82,34 -80,-2C-78,-38 -50,-62 -10,-66Z";

export function style(pen: Pen, stage: number) {
  const brush = "M66,-74L-6,34";
  const shape = `${PALETTE}M59,-80L75,-70L12,26L-4,16Z`;
  frame(pen, shape, "#ff7aa8");
  pen.steel(shape);
  pen.glass(PALETTE, stage > 1 ? ["#ffffff", "#dfe6f5"] : ["#fff4dc", "#eccf9f"], { rim: 0 });
  const spots = [[-48, -28, 13], [-14, -47, 13], [-57, 6, 12], [-40, 36, 12], [56, -14, 13], [-6, 54, 10]] as const;
  spots.slice(0, stage > 1 ? 6 : 5).forEach(([x, y, r], index) => pen.glass(circle(x, y, r), POTS[index]!, { rim: 3, lift: 1 }));
  pen.glass(brush, stage > 1 ? "#2a2440" : "#c2402c", { line: pen.small ? 11 : 9, rim: 3.4, lift: 4 });
  pen.steel("M16,1L4,19", { line: pen.small ? 19 : 17, lift: 5 });
  pen.glass("M8,14C14,20 12,30 2,38C-6,44 -16,46 -24,44C-18,38 -20,28 -14,20C-8,12 2,8 8,14Z", stage > 1 ? ["#31d3ff", "#2a5cff"] : "#ff5f8f", { rim: 3.4, lift: 5 });
  if (stage > 1 && !pen.small) pen.gem(66, -74, 5, "#ffffff");
}

export function collection(pen: Pen, stage: number) {
  const tips = [[-80, -30], [-42, -52], [0, -70], [42, -52], [80, -30]] as const;
  const body = "M-66,62L-80,-26L-52,8L-42,-48L-17,2L0,-66L17,2L42,-48L52,8L80,-26L66,62Q0,74 -66,62Z";
  const shape = body + tips.map(([x, y]) => circle(x, y, 9)).join("");
  frame(pen, shape, "#4a0819");
  pen.steel(shape);
  pen.glass(body, ["#ff3a5f", "#99082e"], { rim: 0 });
  pen.steel("M-52,8L-60,30M-17,2L-20,32M17,2L20,32M52,8L60,30", { line: 3.4 });
  pen.glass("M-68,38Q0,50 68,38L65,58Q0,70 -65,58Z", stage > 1 ? "#2b1550" : "#fff0d2", { rim: 3.6, lift: 2 });
  tips.forEach(([x, y], index) => stage > 1 ? pen.gem(x, y, 7.5, ["#ff4d6d", "#ffd23f", "#ffffff", "#4fd1ff", "#b07bff"][index]!) : pen.bead(x, y, 8));
  const stones = pen.small ? [0] : [-44, -22, 0, 22, 44];
  for (const x of stones) pen.gem(x, 53.5 - Math.abs(x) * .06, x ? 6 : 8, x === 0 ? "#ff2f55" : Math.abs(x) === 22 ? "#2fd08a" : "#3a8cff");
  pen.gem(0, 10, stage > 1 ? 13 : 10, stage > 1 ? "#ffffff" : "#ffd98a");
}
