export type GridBlock = { count: number; columns: number };
export type GridDirection = "ArrowDown" | "ArrowUp" | "ArrowLeft" | "ArrowRight";

/** next index across stacked grids, undefined at a side edge */
export function moveInGrid(blocks: GridBlock[], current: number, direction: GridDirection): number | undefined {
  let start = 0;
  let at = 0;
  while (at < blocks.length - 1 && current >= start + blocks[at]!.count) {
    start += blocks[at]!.count;
    at += 1;
  }
  const block = blocks[at];
  if (!block) return undefined;
  const { count, columns } = block;
  const offset = current - start;
  const column = offset % columns;
  const lastLine = Math.floor((count - 1) / columns);

  if (direction === "ArrowLeft") return column > 0 ? current - 1 : undefined;
  if (direction === "ArrowRight") return column < columns - 1 && offset + 1 < count ? current + 1 : undefined;

  const columnIn = (next: GridBlock) => Math.floor((column / columns) * next.columns);
  if (direction === "ArrowDown") {
    if (Math.floor(offset / columns) < lastLine) return start + Math.min(count - 1, offset + columns);
    const wraps = at === blocks.length - 1;
    const next = blocks[wraps ? 0 : at + 1]!;
    return (wraps ? 0 : start + count) + Math.min(next.count - 1, columnIn(next));
  }
  if (offset >= columns) return current - columns;
  const wraps = at === 0;
  const previous = blocks[wraps ? blocks.length - 1 : at - 1]!;
  const total = blocks.reduce((sum, entry) => sum + entry.count, 0);
  const line = Math.floor((previous.count - 1) / previous.columns) * previous.columns;
  return (wraps ? total : start) - previous.count + Math.min(previous.count - 1, line + columnIn(previous));
}
