const FAR = 1e20;

function line(grid: Float64Array, start: number, stride: number, count: number, f: Float64Array, v: Uint16Array, z: Float64Array) {
  v[0] = 0; z[0] = -FAR; z[1] = FAR; f[0] = grid[start]!;
  for (let q = 1, k = 0, s = 0; q < count; q++) {
    f[q] = grid[start + q * stride]!;
    do {
      const r = v[k]!;
      s = (f[q]! - f[r]! + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k]! && --k > -1);
    v[++k] = q; z[k] = s; z[k + 1] = FAR;
  }
  for (let q = 0, k = 0; q < count; q++) {
    while (z[k + 1]! < q) k++;
    const r = v[k]!;
    grid[start + q * stride] = f[r]! + (q - r) * (q - r);
  }
}

// innen positiv
export function distance(mask: Uint8ClampedArray, size: number): Float32Array {
  const count = size * size;
  const out = new Float64Array(count), into = new Float64Array(count);
  for (let index = 0; index < count; index++) {
    const a = mask[index * 4]! / 255;
    const d = .5 - a;
    out[index] = a >= 1 ? 0 : a <= 0 ? FAR : Math.max(0, d) ** 2;
    into[index] = a >= 1 ? FAR : a <= 0 ? 0 : Math.max(0, -d) ** 2;
  }
  const f = new Float64Array(size), z = new Float64Array(size + 1), v = new Uint16Array(size);
  for (const grid of [out, into]) {
    for (let x = 0; x < size; x++) line(grid, x, size, size, f, v, z);
    for (let y = 0; y < size; y++) line(grid, y * size, 1, size, f, v, z);
  }
  const made = new Float32Array(count);
  for (let index = 0; index < count; index++) made[index] = Math.min(1e4, Math.sqrt(into[index]!)) - Math.min(1e4, Math.sqrt(out[index]!));
  return made;
}

export function soften(values: Float32Array, size: number, radius: number): Float32Array {
  const r = Math.round(radius);
  if (r < 1) return values;
  let from = values;
  for (let pass = 0; pass < 4; pass++) {
    const to = new Float32Array(values.length);
    const [step, row] = pass % 2 ? [size, 1] : [1, size];
    for (let one = 0; one < size; one++) {
      const start = one * row;
      let sum = from[start]! * (r + 1);
      for (let index = 0; index < r; index++) sum += from[start + Math.min(size - 1, index) * step]!;
      for (let index = 0; index < size; index++) {
        sum += from[start + Math.min(size - 1, index + r) * step]!;
        to[start + index * step] = sum / (r * 2 + 1);
        sum -= from[start + Math.max(0, index - r) * step]!;
      }
    }
    from = to;
  }
  return from;
}
