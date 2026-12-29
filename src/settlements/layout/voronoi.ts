import type { Vec2 } from '../../core/types.js';
import { centroid, clipHalfPlane, dist, mix } from './geometry.js';

/** Voronoi cells limited by a convex border. Simple O(n²) clipping: fine for the tens of cells of a town. */
export function voronoiCells(sites: readonly Vec2[], border: readonly Vec2[]): Vec2[][] {
  return sites.map((s, i) => {
    let cell: Vec2[] = border.slice();
    sites.forEach((q, j) => {
      const d = dist(s, q);
      if (i !== j && d > 1e-6 && cell.length) cell = clipHalfPlane(cell, mix(s, q, 0.5), [(q[0] - s[0]) / d, (q[1] - s[1]) / d]);
    });
    return cell;
  });
}
/** Moves sites to the middle of their cells, which evens out sizes. The first `fixed` sites stay. */
export function relaxSites(sites: readonly Vec2[], border: readonly Vec2[], times: number, fixed = 0): Vec2[] {
  let out = sites.slice();
  for (let t = 0; t < times; t++) { const cells = voronoiCells(out, border); out = out.map((s, i) => (i < fixed || cells[i]!.length < 3 ? s : centroid(cells[i]!))); }
  return out;
}

/** Cells as a planar graph: shared vertices, so moving one vertex bends every street and block that uses it. */
export interface CellGraph { points: Vec2[]; cells: number[][] }

/** Joins vertices closer than `weld` metres and removes degenerate cells. */
export function cellGraph(cells: readonly Vec2[][], weld: number): CellGraph {
  const points: Vec2[] = [], count: number[] = [];
  const index = (p: Vec2): number => {
    let best = -1, bd = weld;
    points.forEach((q, i) => { const d = dist(p, q); if (d < bd) { bd = d; best = i; } });
    if (best < 0) { points.push(p); count.push(1); return points.length - 1; }
    const n = ++count[best]!; points[best] = mix(points[best]!, p, 1 / n);
    return best;
  };
  const ids = cells.map((c) => c.map(index).filter((v, i, all) => v !== all[(i + 1) % all.length]));
  return { points, cells: ids.filter((c) => c.length >= 3) };
}
export const edgeKey = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Shortest path between vertices over the given edges; `cost` can favour some of them. */
export function shortestPath(points: readonly Vec2[], edges: Iterable<readonly [number, number]>, from: number, to: (i: number) => boolean, cost: (a: number, b: number) => number = () => 1): number[] {
  const near = new Map<number, number[]>();
  for (const [a, b] of edges) { (near.get(a) ?? near.set(a, []).get(a)!).push(b); (near.get(b) ?? near.set(b, []).get(b)!).push(a); }
  const best = new Map<number, number>([[from, 0]]), back = new Map<number, number>(), open = new Set([from]);
  while (open.size) {
    let cur = -1;
    for (const i of open) if (cur < 0 || best.get(i)! < best.get(cur)!) cur = i;
    open.delete(cur);
    if (to(cur)) { const path = [cur]; while (back.has(path[0]!)) path.unshift(back.get(path[0]!)!); return path; }
    for (const n of near.get(cur) ?? []) {
      const d = best.get(cur)! + dist(points[cur]!, points[n]!) * cost(cur, n);
      if (d < (best.get(n) ?? Infinity) - 1e-9) { best.set(n, d); back.set(n, cur); open.add(n); }
    }
  }
  return [];
}
