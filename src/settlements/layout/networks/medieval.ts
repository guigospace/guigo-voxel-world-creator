import type { Rng } from '../../../core/rng.js';
import type { Vec2 } from '../../../core/types.js';
import { centroid, dist, distanceToEdges, insetPolygon, insidePolygon, mix, polygonArea, roundPoint } from '../geometry.js';
import type { NetworkInput, NetworkOutput, Street } from '../types.js';
import { cellGraph, edgeKey, relaxSites, shortestPath, voronoiCells } from '../voronoi.js';

/** Irregular old town: blocks are relaxed Voronoi cells, streets their edges, main streets the way from each gate to the market. */
export function medievalNetwork(input: NetworkInput, rng: Rng): NetworkOutput {
  const { boundary, widths, blockSize, squareSize, gates } = input;
  const count = Math.max(5, Math.round(polygonArea(boundary) / (blockSize * blockSize)));
  const middle: Vec2 = [rng.range(-0.05, 0.05) * input.width, rng.range(-0.06, 0.02) * input.depth];
  const sites: Vec2[] = [middle];
  // ring of neighbours around the market keeps its cell close to the wanted size
  const around = Math.min(6, count - 1), reach = squareSize / 2 + blockSize * 0.42, turn = rng.range(0, Math.PI);
  for (let i = 0; i < around; i++) { const a = turn + (i / around) * Math.PI * 2; sites.push([middle[0] + Math.sin(a) * reach * 1.12, middle[1] + Math.cos(a) * reach * 1.12]); }
  for (let tries = 0; sites.length < count && tries < 4000; tries++) {
    const p: Vec2 = [rng.range(-0.5, 0.5) * input.width, rng.range(-0.5, 0.5) * input.depth];
    if (insidePolygon(boundary, p) && sites.every((s) => dist(s, p) > blockSize * 0.72)) sites.push(p);
  }
  const g = cellGraph(voronoiCells(relaxSites(sites, boundary, 2, 1 + around), boundary), 9), { points, cells } = g;

  // gates: the nearest place where a street already meets the border moves to the gate
  const uses = new Map<string, number>();
  for (const c of cells) c.forEach((a, i) => { const k = edgeKey(a, c[(i + 1) % c.length]!); uses.set(k, (uses.get(k) ?? 0) + 1); });
  const edges = [...uses].filter(([, n]) => n > 1).map(([k]) => k.split('-').map(Number) as [number, number]);
  const isBorder = points.map((p) => distanceToEdges(boundary, p) < 1), degree = new Map<number, number>();
  for (const [a, b] of edges) { degree.set(a, (degree.get(a) ?? 0) + 1); degree.set(b, (degree.get(b) ?? 0) + 1); }
  const entry: number[] = [];
  for (const gate of gates) {
    let best = -1, bd = Infinity;
    points.forEach((p, i) => { if (!isBorder[i] || !degree.get(i) || entry.includes(i)) return; const d = dist(p, [gate.x, gate.z]); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) points[best] = [gate.x, gate.z];
    entry.push(best);
  }
  const market = cells[0]!, mainEdges = new Set<string>(), mains: number[][] = [];
  entry.forEach((from) => {
    if (from < 0) return;
    const path = shortestPath(points, edges, from, (i) => market.includes(i), (a, b) => (mainEdges.has(edgeKey(a, b)) ? 0.6 : 1));
    if (path.length < 2) return;
    // straighten the way a little; blocks follow because they share the vertices
    for (let i = 1; i < path.length - 1; i++) if (!isBorder[path[i]!]) points[path[i]!] = mix(points[path[i]!]!, mix(points[path[i - 1]!]!, points[path[i + 1]!]!, 0.5), 0.4);
    // stop where it joins an earlier main street
    const cut = path.findIndex((v, i) => i > 0 && mainEdges.has(edgeKey(path[i - 1]!, v)));
    mains.push(cut > 0 ? path.slice(0, cut) : path);
    path.forEach((v, i) => { if (i) mainEdges.add(edgeKey(path[i - 1]!, v)); });
  });
  const streets: Street[] = mains.filter((m) => m.length > 1).map((m, i) => ({ id: i ? `gate-street-${i}` : 'main-street', kind: 'main', width: widths.main, points: m.map((v) => points[v]!) }));

  // market edges belong to one closed street; the rest is chained by the straightest continuation
  const left = new Set(edges.map(([a, b]) => edgeKey(a, b)).filter((k) => !mainEdges.has(k)));
  const ring = market.map((v, i) => edgeKey(v, market[(i + 1) % market.length]!));
  if (ring.every((k) => left.has(k))) { ring.forEach((k) => left.delete(k)); streets.push({ id: 'market-street', kind: 'street', width: widths.street, points: [...market, market[0]!].map((v) => points[v]!) }); }
  const next = (from: number, at: number): number => {
    const d1 = dist(points[from]!, points[at]!); let best = -1, score = 0.55;
    for (const k of left) {
      const [a, b] = k.split('-').map(Number) as [number, number], to = a === at ? b : b === at ? a : -1;
      if (to < 0) continue;
      const d2 = dist(points[at]!, points[to]!), dot = ((points[at]![0] - points[from]![0]) * (points[to]![0] - points[at]![0]) + (points[at]![1] - points[from]![1]) * (points[to]![1] - points[at]![1])) / (d1 * d2);
      if (dot > score) { score = dot; best = to; }
    }
    return best;
  };
  while (left.size) {
    const first = left.values().next().value as string, line = first.split('-').map(Number);
    left.delete(first);
    for (const end of [0, 1]) {
      if (end) line.reverse();
      for (let n = next(line[line.length - 2]!, line[line.length - 1]!); n >= 0; n = next(line[line.length - 2]!, line[line.length - 1]!)) { left.delete(edgeKey(line[line.length - 1]!, n)); line.push(n); }
    }
    const kind = line.length > 3 ? 'street' : 'lane';
    streets.push({ id: `${kind}-${streets.length}`, kind, width: widths[kind], points: line.map((v) => points[v]!) });
  }
  const widthOf = (a: Vec2, b: Vec2): number => { const s = streets.find((q) => q.points.some((p, i) => i > 0 && ((p === b && q.points[i - 1] === a) || (p === a && q.points[i - 1] === b)))); return s ? s.width / 2 : 0; };
  const inner = cells.map((c) => insetPolygon(c.map((v) => points[v]!), widthOf));
  const blocks: NetworkOutput['blocks'] = [];
  inner.slice(1).forEach((polygon) => { if (polygon.length >= 3 && polygonArea(polygon) > 60) blocks.push({ id: `block-${blocks.length + 1}`, polygon, center: roundPoint(centroid(polygon)), area: polygonArea(polygon) }); });
  const plaza = inner[0]!, center = roundPoint(centroid(plaza)), size = Math.min(squareSize * 1.25, Math.floor(distanceToEdges(plaza, center) * 2));
  return {
    streets: streets.map((s) => ({ ...s, points: s.points.map((p) => roundPoint(p)) })), blocks,
    squares: [{ id: 'square', center, shape: 'round', size, rotation: 0, polygon: plaza, ringed: true }],
  };
}
