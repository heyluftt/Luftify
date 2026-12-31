const FAR = 1e9;
let grid = new Float32Array(0), inner = new Float32Array(0), line = new Float32Array(0), roots = new Float32Array(0), spots = new Int32Array(0);

function ready(pixels: number, longest: number) {
  if (grid.length < pixels) { grid = new Float32Array(pixels); inner = new Float32Array(pixels); }
  if (line.length <= longest) { line = new Float32Array(longest + 1); roots = new Float32Array(longest + 2); spots = new Int32Array(longest + 1); }
}

// felzenszwalb, eine zeile oder spalte
function sweep(data: Float32Array, start: number, stride: number, length: number) {
  let top = 0;
  spots[0] = 0;
  roots[0] = -FAR;
  roots[1] = FAR;
  line[0] = data[start]!;
  for (let at = 1; at < length; at++) {
    const value = line[at] = data[start + at * stride]!;
    if (value >= FAR) continue;
    let cut = 0;
    do {
      const spot = spots[top]!;
      cut = (value - line[spot]! + at * at - spot * spot) / (at - spot) / 2;
    } while (cut <= roots[top]! && --top > -1);
    spots[++top] = at;
    roots[top] = cut;
    roots[top + 1] = FAR;
  }
  for (let at = 0, part = 0; at < length; at++) {
    while (roots[part + 1]! < at) part++;
    const spot = spots[part]!;
    data[start + at * stride] = line[spot]! + (at - spot) ** 2;
  }
}

function spread(data: Float32Array, width: number, height: number) {
  for (let x = 0; x < width; x++) sweep(data, x, width, height);
  for (let y = 0; y < height; y++) sweep(data, y * width, 1, width);
}

// rot deckung, grün tiefe innen, blau abstand außen
export function fieldFrom(image: ImageData, deep: number, reach: number) {
  const { data, width, height } = image;
  const pixels = width * height;
  ready(pixels, Math.max(width, height));
  for (let index = 0; index < pixels; index++) {
    const cover = data[index * 4 + 3]! / 255;
    grid[index] = cover >= 1 ? 0 : cover <= 0 ? FAR : Math.max(0, .5 - cover) ** 2;
    inner[index] = cover >= 1 ? FAR : cover <= 0 ? 0 : Math.max(0, cover - .5) ** 2;
  }
  spread(grid, width, height);
  spread(inner, width, height);
  for (let index = 0, at = 0; index < pixels; index++, at += 4) {
    data[at] = data[at + 3]!;
    data[at + 1] = Math.sqrt(inner[index]!) / deep * 255;
    data[at + 2] = 255 - Math.sqrt(grid[index]!) / reach * 255;
  }
}
