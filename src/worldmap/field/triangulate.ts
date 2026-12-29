import type { Vec2 } from '../../core/types.js';

/** Delaunay triangulation (Bowyer-Watson), returned as unique edges between point indexes. */
export function delaunayEdges(points: readonly Vec2[]): Vec2[] {
  const n = points.length;
  if (n < 2) return [];
  if (n === 2) return [[0, 1]];
  const p: Vec2[] = [...points.map(([x, y], i): Vec2 => [x + i * 1e-7, y + ((i * 7) % 5) * 1e-7]), [-1e4, -1e4], [1e4, -1e4], [0, 2e4]];
  let triangles: [number, number, number][] = [[n, n + 1, n + 2]];
  const contains = ([a, b, c]: [number, number, number], [x, y]: Vec2): boolean => {
    const ax = p[a]![0] - x, ay = p[a]![1] - y, bx = p[b]![0] - x, by = p[b]![1] - y, cx = p[c]![0] - x, cy = p[c]![1] - y;
    const det = (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
    const turn = (p[b]![0] - p[a]![0]) * (p[c]![1] - p[a]![1]) - (p[b]![1] - p[a]![1]) * (p[c]![0] - p[a]![0]);
    return turn > 0 ? det > 0 : det < 0;
  };
  for (let i = 0; i < n; i++) {
    const bad = triangles.filter((t) => contains(t, p[i]!)), border = new Map<string, Vec2>();
    for (const [a, b, c] of bad) for (const [s, e] of [[a, b], [b, c], [c, a]] as Vec2[]) {
      const key = s < e ? `${s},${e}` : `${e},${s}`;
      if (border.has(key)) border.delete(key); else border.set(key, [s, e]);
    }
    triangles = triangles.filter((t) => !bad.includes(t));
    for (const [s, e] of border.values()) triangles.push([s, e, i]);
  }
  const edges = new Map<string, Vec2>();
  for (const [a, b, c] of triangles) for (const [s, e] of [[a, b], [b, c], [c, a]] as Vec2[])
    if (s < n && e < n) edges.set(s < e ? `${s},${e}` : `${e},${s}`, s < e ? [s, e] : [e, s]);
  return [...edges.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
