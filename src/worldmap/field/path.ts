import { MinHeap } from './grid.js';

/** A* over the raster. `cost` returns the price of entering a cell (at least `least`) or Infinity. */
export function findCells(n: number, from: number, to: number, least: number, cost: (cell: number, previous: number) => number): number[] | null {
  const best = new Map<number, number>([[from, 0]]), parent = new Map<number, number>(), done = new Set<number>(), heap = new MinHeap();
  const ti = to % n, tj = Math.floor(to / n), guess = (k: number): number => Math.hypot((k % n) - ti, Math.floor(k / n) - tj) * least;
  heap.push(from, guess(from));
  while (heap.size) {
    const k = heap.pop();
    if (done.has(k)) continue;
    done.add(k);
    if (k === to) {
      const out = [k];
      for (let c = parent.get(k); c !== undefined; c = parent.get(c)) out.push(c);
      return out.reverse();
    }
    const i = k % n, j = Math.floor(k / n), g = best.get(k)!;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if ((!a && !b) || i + a < 0 || j + b < 0 || i + a >= n || j + b >= n) continue;
      const m = k + b * n + a;
      if (done.has(m)) continue;
      const step = cost(m, k) * (a && b ? Math.SQRT2 : 1), total = g + step;
      if (total < (best.get(m) ?? Infinity)) { best.set(m, total); parent.set(m, k); heap.push(m, total + guess(m)); }
    }
  }
  return null;
}
