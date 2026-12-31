import { box, circle, heart, polar, type Pen } from "../pen";
import { frame } from "../frame";

const NIGHT = "#0b0d14";

export function hours(pen: Pen, stage: number) {
  const x = -10, y = 9;
  const dark = pen.metal === 4;
  const shape = `${circle(x, y, 70)}${circle(62, -58, 17)}M36,-52L62,-75L79,-58L56,-30Z`;
  frame(pen, shape, stage < 3 ? "#2f6bff" : dark ? "#6ea0ff" : "#0b2a9c");
  pen.steel(shape);
  pen.glass(circle(x, y, 66), dark ? NIGHT : ["#3a7bff", "#0d2fc4"], { rim: 0 });
  if (!pen.small) pen.ripples.push({ x, y, from: 28, to: 64, period: 3.4, depth: .16 });
  if (stage === 3) pen.glass(circle(x, y, 46), ["#5fd3ff", "#1f8ff0"], { rim: 2.6 });
  else if (stage > 3 && !pen.small) pen.steel(circle(x, y, 47), { line: 2.2 });
  pen.glass(circle(x, y, 22), stage === 1 ? "#f6ead2" : dark ? "#2f6bff" : "#ff8a3c", { rim: 4 });
  if (stage >= 4 && !pen.small) for (let index = 0; index < 8; index++) pen.bead(...polar(x, y, 15.5, index * 45), 2);
  if (stage >= 4) pen.gem(x, y, 7, dark ? "#ffffff" : "#9fe4ff");
  else pen.steel(circle(x, y, 5), { lift: 2 });
  pen.glass(circle(62, -58, 13), dark ? "#1c2b66" : "#f6ead2", { rim: 0 });
  pen.steel("M62,-58L62,2L42,26", { line: pen.small ? 13 : 9, lift: 5 });
  pen.steel("M46,18L30,38", { line: pen.small ? 17 : 14, lift: 6 });
  if (!pen.small) pen.glass("M43,22L33,34", dark ? "#2f6bff" : "#ff8a3c", { line: 6, rim: 0, lift: 6 });
  pen.steel(circle(62, -58, 6), { lift: 6 });
}

const SHELLS = ["#ffc91f", "#ff6a4d", "#38c6c0"] as const;

export function songs(pen: Pen, stage: number) {
  const more = Math.min(stage, 3) - 1;
  const lift = 15;
  const top = -54 + more * lift / 2;
  const tape = (n: number) => box(-80 + n * 5, top - n * lift, 160 - n * 10, 108, 12);
  const all = Array.from({ length: more + 1 }, (_, n) => tape(more - n)).join("");
  frame(pen, all, "#2b2730");
  pen.steel(all);
  for (let n = more; n > 0; n--) pen.glass(tape(n), SHELLS[n]!, { rim: 3.4 });
  pen.steel(tape(0), { line: 7, lift: 2 }, true);
  pen.glass(tape(0), ["#ffd83a", "#f5a800"], { rim: 0, lift: 2 });
  pen.glass(box(-64, top + 13, 128, 60, 7), "#1b1820", { lift: 2 });
  if (!pen.small) {
    pen.glass(box(-57, top + 19, 114, 13, 3), "#fff3d8", { rim: 0, lift: 2 });
    pen.tint(`M-50,${top + 25.5}H14`, "#ff6a4d", 3);
    for (const side of [-1, 1]) for (const y of [top + 9, top + 98]) pen.bead(side * 71, y, 2.8);
  }
  for (const side of [-1, 1]) {
    const y = top + (pen.small ? 43 : 51);
    pen.glass(circle(side * 31, y, pen.small ? 14 : 13), "#fff3d8", { rim: 3, lift: 3 });
    pen.steel(Array.from({ length: 3 }, (_, n) => { const [ax, ay] = polar(side * 31, y, 9.5, n * 60 + 15), [bx, by] = polar(side * 31, y, -9.5, n * 60 + 15); return `M${ax},${ay}L${bx},${by}`; }).join(""), { line: pen.small ? 0.1 : 3, lift: 3 });
    pen.steel(circle(side * 31, y, 5), { lift: 4 });
  }
  if (!pen.small) pen.glass(box(-13, top + 43, 26, 16, 3), "#6b3b1f", { rim: 2, lift: 2 });
  pen.glass(`M-44,${top + 106}L-36,${top + 83}H36L44,${top + 106}Z`, "#e08600", { lift: 3 });
  if (stage >= 3) for (const side of [-1, 0, 1]) pen.gem(side * 22, top + 95, 5, side ? "#ff4d6a" : "#ffffff");
}

const BARS = [16, 30, 42, 30, 16];

export function together(pen: Pen, stage: number) {
  const dark = pen.metal === 4;
  const cup = (side: number) => box(side * 63 - 19, 4, 38, 66, 17);
  const band = "M-63,22V4A63,63 0 0 1 63,4V22";
  const whole = `${cup(-1)}${cup(1)}M-72,24V4A72,72 0 0 1 72,4V24L58,62H-58Z`;
  const purple = dark ? NIGHT : ["#b45cff", "#5d16c9"] as const;
  if (stage === 1) {
    pen.steel(band, { line: 28 });
    pen.steel(cup(-1) + cup(1), { line: 12 }, true);
  } else {
    frame(pen, whole, dark ? "#ff5fa2" : stage === 3 ? "#33106e" : "#d9a8ff");
    pen.steel(whole);
    pen.glass("M-54,24V4A54,54 0 0 1 54,4V24L48,56H-48Z", dark ? "#1a1026" : "#2a0f52", { rim: 0 });
    if (stage < 4) BARS.forEach((height, index) => {
      const tall = pen.small ? height * .9 : height;
      if (!pen.small || index % 2 === 0) pen.glass(`M${(index - 2) * 15},${22 - tall / 2}V${22 + tall / 2}`, stage === 2 ? "#ffd9f3" : index % 2 ? "#ffb84d" : "#ff7ac8", { line: pen.small ? 11 : 6, rim: 2.2, lift: 2 });
    });
    else {
      pen.glass(heart(0, 20, 27), "#ff3d7f", { rim: 4, lift: 3 });
      if (!pen.small) pen.tint(heart(-3, 15, 13), "#ff86b0");
    }
  }
  pen.glass(band, purple, { line: 11, rim: 4 });
  for (const side of [-1, 1]) {
    pen.glass(cup(side), purple, { rim: 4, lift: 3 });
    pen.glass(box(side * 63 - 8, 16, 16, 42, 8), dark ? "#ff3d7f" : "#ffc9f0", { rim: 2.6, lift: 4 });
  }
  if (stage >= 3 && !pen.small) for (const angle of [-122, -90, -58]) pen.gem(...polar(0, 4, 63, angle), angle === -90 ? 6 : 4.4, dark ? "#ff9ac0" : "#ffffff");
}
