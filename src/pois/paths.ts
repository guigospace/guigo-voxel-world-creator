import type { Vec2 } from '../core/types.js';

/** Axis-aligned rectangle in site metres. `solid` blocks people; other rects are only avoided. */
export interface Rect { x0: number; z0: number; x1: number; z1: number; solid: boolean }
export const rectAt = (x: number, z: number, w: number, d: number, solid = true): Rect => ({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, solid });
export const overlaps = (a: Rect, b: Rect, gap = 0): boolean => a.x0 < b.x1 + gap - 1e-6 && a.x1 > b.x0 - gap + 1e-6 && a.z0 < b.z1 + gap - 1e-6 && a.z1 > b.z0 - gap + 1e-6;

const CELL = 0.5;
/** Cheapest walk between two points inside |x|, |z| <= half: goes around solids (with `clearance` metres), avoids open areas such as fields. Null when closed. */
export function findPath(from: Vec2, to: Vec2, rects: readonly Rect[], half: number, clearance = 0.7): Vec2[] | null {
  const n = Math.floor((2 * half) / CELL) + 1, idx = (x: number): number => Math.max(0, Math.min(n - 1, Math.round((x + half) / CELL))), pos = (i: number): number => i * CELL - half;
  const cost = new Float32Array(n * n).fill(1);
  for (const r of rects) {
    const c = r.solid ? clearance : 0.3;
    for (let k = Math.max(0, Math.ceil((r.z0 - c + half) / CELL)); k <= Math.min(n - 1, Math.floor((r.z1 + c + half) / CELL)); k++)
      for (let i = Math.max(0, Math.ceil((r.x0 - c + half) / CELL)); i <= Math.min(n - 1, Math.floor((r.x1 + c + half) / CELL)); i++) cost[k * n + i] = r.solid ? Infinity : Math.max(cost[k * n + i]!, 8);
  }
  const start = idx(from[1]) * n + idx(from[0]), goal = idx(to[1]) * n + idx(to[0]);
  // the ends may touch the clearance of the building they serve
  for (const [px, pz] of [from, to]) for (let k = -1; k <= 1; k++) for (let i = -1; i <= 1; i++) { const a = idx(pz) + k, c = idx(px) + i; if (a >= 0 && a < n && c >= 0 && c < n && cost[a * n + c] === Infinity && !rects.some((r) => r.solid && pos(c) > r.x0 && pos(c) < r.x1 && pos(a) > r.z0 && pos(a) < r.z1)) cost[a * n + c] = 2; }
  const dist = new Float32Array(n * n).fill(Infinity), prev = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n), heap: [number, number][] = [[0, start]];
  dist[start] = 0;
  const push = (e: [number, number]): void => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
  const pop = (): [number, number] => { const top = heap[0]!, last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l; if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return top; };
  while (heap.length) {
    const [, at] = pop();
    if (done[at]) continue; done[at] = 1;
    if (at === goal) break;
    const i = at % n, k = (at - i) / n;
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const a = i + di, c = k + dk; if (a < 0 || c < 0 || a >= n || c >= n) continue;
      const to2 = c * n + a, w = cost[to2]!; if (w === Infinity || (di && dk && (cost[k * n + a] === Infinity || cost[c * n + i] === Infinity))) continue;
      const nd = dist[at]! + w * (di && dk ? 1.4142 : 1);
      if (nd < dist[to2]! - 1e-4) { dist[to2] = nd; prev[to2] = at; push([nd, to2]); }
    }
  }
  if (dist[goal] === Infinity) return null;
  const cells: Vec2[] = [];
  for (let at = goal; at !== -1; at = prev[at]!) cells.push([pos(at % n), pos(Math.floor(at / n))]);
  cells.reverse();
  // keep only the corners
  return [from, ...cells.filter((p, i) => { const a = cells[i - 1], b = cells[i + 1]; return a && b && (Math.abs(p[0] - a[0] - (b[0] - p[0])) > 1e-6 || Math.abs(p[1] - a[1] - (b[1] - p[1])) > 1e-6); }), to];
}

export function nearPath(x: number, z: number, path: readonly Vec2[], distance: number): boolean {
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, az] = path[i]!, dx = path[i + 1]![0] - ax, dz = path[i + 1]![1] - az, len = dx * dx + dz * dz, t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len)) : 0;
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < distance) return true;
  }
  return false;
}
