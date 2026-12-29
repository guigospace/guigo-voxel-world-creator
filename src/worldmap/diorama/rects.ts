export interface CellRect { x0: number; z0: number; x1: number; z1: number; key: number }
/** Joins equal neighbouring cells into rectangles (exclusive end). `keyOf` returns a negative number for cells to skip. */
export function mergeCells(n: number, keyOf: (k: number, i: number, j: number) => number): CellRect[] {
  const keys = new Int32Array(n * n), out: CellRect[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) keys[j * n + i] = keyOf(j * n + i, i, j);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const key = keys[j * n + i]!;
    if (key < 0) continue;
    let x1 = i + 1, z1 = j + 1;
    while (x1 < n && keys[j * n + x1] === key) x1++;
    grow: for (; z1 < n; z1++) for (let a = i; a < x1; a++) if (keys[z1 * n + a] !== key) break grow;
    for (let b = j; b < z1; b++) keys.fill(-1, b * n + i, b * n + x1);
    out.push({ x0: i, z0: j, x1, z1, key });
  }
  return out;
}
