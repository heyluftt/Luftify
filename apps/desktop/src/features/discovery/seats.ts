/** Sainte-Laguë, small groups get one too */
export function seats(weights: readonly number[], count: number): number[] {
  const given = weights.map(() => 0);
  if (!weights.some((weight) => weight > 0)) return given;
  for (let seat = 0; seat < count; seat++) {
    let best = 0;
    for (let index = 1; index < weights.length; index++) {
      if (weights[index]! / (2 * given[index]! + 1) > weights[best]! / (2 * given[best]! + 1)) best = index;
    }
    given[best]! += 1;
  }
  return given;
}

export function drawWeighted<T>(items: readonly T[], weight: (item: T) => number, count: number, random = Math.random): T[] {
  const left = [...items];
  const drawn: T[] = [];
  while (left.length && drawn.length < count) {
    let point = random() * left.reduce((sum, item) => sum + weight(item), 0);
    let index = left.findIndex((item) => (point -= weight(item)) <= 0);
    if (index < 0) index = left.length - 1;
    drawn.push(left.splice(index, 1)[0]!);
  }
  return drawn;
}
