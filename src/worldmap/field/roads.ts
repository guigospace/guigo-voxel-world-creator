import type { Vec2, Vec3 } from '../../core/types.js';
import { Noise2 } from '../../core/rng.js';
import { components } from './grid.js';
import { findCells } from './path.js';
import { SITE_RULES } from './site-rules.js';
import type { Placement } from './sites.js';
import { delaunayEdges } from './triangulate.js';
import { CELL, KIND_LAND, KIND_RIVER, KIND_SEA, ROAD_MAIN, ROAD_SEA, ROAD_TRAIL, type MapBridge, type MapField, type MapRoad, type SiteType } from './types.js';

const MAIN: readonly SiteType[] = ['city', 'town', 'castle', 'fortress', 'port'];
export const isLinked = (type: SiteType): boolean => !SITE_RULES[type].scenery;

interface Edge { a: number; b: number; sea: boolean; length: number }
class Groups {
  private readonly parent: number[];
  constructor(count: number) { this.parent = Array.from({ length: count }, (_, i) => i); }
  root(i: number): number { while (this.parent[i] !== i) i = this.parent[i]!; return i; }
  join(a: number, b: number): boolean { const x = this.root(a), y = this.root(b); if (x === y) return false; this.parent[x] = y; return true; }
}

/** Which landmass each cell belongs to (rivers do not split it); -1 at sea. */
function landmasses(f: MapField): Int16Array {
  const out = new Int16Array(f.n * f.n).fill(-1), mask = f.kind.map((k) => (k === KIND_SEA ? 0 : 1));
  components(mask, f.n, 1).forEach((cells, id) => { for (const k of cells) out[k] = id; });
  return out;
}

export interface RoadNetwork { roads: MapRoad[]; bridges: MapBridge[]; neighbors: string[][] }

/** Links every site: shortest tree by land plus some shortcuts, and ship routes between landmasses. */
export function buildRoads(f: MapField, sites: readonly Placement[], seed: number, lift: number): RoadNetwork {
  const { n } = f, nodes = sites.filter((s) => isLinked(s.type)), mass = landmasses(f), cell = (p: { i: number; j: number }): number => Math.round(p.j) * n + Math.round(p.i);
  const triangles = delaunayEdges(sites.map((s): Vec2 => [s.i, s.j])), neighbors = sites.map((_, i) => triangles.flatMap(([a, b]) => (a === i ? [sites[b]!.id] : b === i ? [sites[a]!.id] : [])));
  const dist = (a: number, b: number): number => Math.hypot(nodes[a]!.i - nodes[b]!.i, nodes[a]!.j - nodes[b]!.j);
  const same = (a: number, b: number): boolean => mass[cell(nodes[a]!)] === mass[cell(nodes[b]!)];
  const near = delaunayEdges(nodes.map((s): Vec2 => [s.i, s.j])).filter(([a, b]) => same(a, b)).map(([a, b]) => ({ a, b, length: dist(a, b) }));
  const all: { a: number; b: number; length: number }[] = [];
  for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) all.push({ a, b, length: dist(a, b) });
  const short = (x: { length: number; a: number; b: number }, y: { length: number; a: number; b: number }): number => x.length - y.length || x.a - y.a || x.b - y.b;
  near.sort(short); all.sort(short);

  const groups = new Groups(nodes.length), edges: Edge[] = [];
  for (const e of near) if (groups.join(e.a, e.b)) edges.push({ ...e, sea: false });
  for (const e of all) if (same(e.a, e.b) && groups.join(e.a, e.b)) edges.push({ ...e, sea: false });
  // shortcuts where the way around is long
  let extra = Math.round(nodes.length * 0.35);
  for (const e of near) {
    if (!extra) break;
    if (edges.some((o) => o.a === e.a && o.b === e.b)) continue;
    if (graphDistance(nodes.length, edges, e.a, e.b) > e.length * 2.1) { edges.push({ ...e, sea: false }); extra--; }
  }
  // ports are the natural ends of a ship route
  const bonus = (e: { a: number; b: number; length: number }): number => e.length * (nodes[e.a]!.type === 'port' ? 0.6 : 1) * (nodes[e.b]!.type === 'port' ? 0.6 : 1);
  for (const e of [...all].sort((x, y) => bonus(x) - bonus(y) || short(x, y))) if (groups.join(e.a, e.b)) edges.push({ ...e, sea: true });

  const main = (e: Edge): boolean => MAIN.includes(nodes[e.a]!.type) && MAIN.includes(nodes[e.b]!.type);
  edges.sort((x, y) => Number(x.sea) - Number(y.sea) || Number(main(y)) - Number(main(x)) || short(x, y));
  const bridges: MapBridge[] = [], roads: MapRoad[] = [], bend = new Noise2(seed + 71);
  for (const e of edges) {
    const A = nodes[e.a]!, B = nodes[e.b]!, kind = e.sea ? 'sea' : main(e) ? 'road' : 'trail';
    const cells = e.sea ? seaCells(f, cell(A), cell(B)) : landCells(f, sites, A, B, bend);
    if (!cells) continue;
    mark(f, cells, kind);
    if (!e.sea) addBridges(f, cells, bridges, lift);
    const points = smooth(f, cells, lift);
    let length = 0;
    for (let i = 1; i < points.length; i++) length += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![2] - points[i - 1]![2]);
    roads.push({ id: `${kind}-${A.id}-${B.id}`, from: A.id, to: B.id, kind, points, length: Math.round(length * 100) / 100 });
  }
  return { roads, bridges, neighbors };
}

function graphDistance(count: number, edges: readonly Edge[], a: number, b: number): number {
  const d = new Array<number>(count).fill(Infinity), done = new Set<number>();
  d[a] = 0;
  for (;;) {
    let k = -1;
    for (let i = 0; i < count; i++) if (!done.has(i) && d[i]! < Infinity && (k < 0 || d[i]! < d[k]!)) k = i;
    if (k < 0 || k === b) return d[b]!;
    done.add(k);
    for (const e of edges) if (e.a === k || e.b === k) { const o = e.a === k ? e.b : e.a; d[o] = Math.min(d[o]!, d[k]! + e.length); }
  }
}

function landCells(f: MapField, sites: readonly Placement[], A: Placement, B: Placement, bend: Noise2): number[] | null {
  const { n } = f, blocked = new Uint8Array(n * n);
  for (const s of sites) if (s !== A && s !== B && !SITE_RULES[s.type].sea) {
    const r = s.radius / CELL + 0.6;
    for (let j = Math.max(0, Math.floor(s.j - r)); j <= Math.min(n - 1, s.j + r); j++) for (let i = Math.max(0, Math.floor(s.i - r)); i <= Math.min(n - 1, s.i + r); i++)
      if (Math.hypot(i - s.i, j - s.j) <= r) blocked[j * n + i] = 1;
  }
  return findCells(n, Math.round(A.j) * n + Math.round(A.i), Math.round(B.j) * n + Math.round(B.i), 0.5, (m, k) => {
    if (f.kind[m] === KIND_SEA) return Infinity;
    if (blocked[m]) return 25;
    if (f.kind[m] === KIND_RIVER) return 7;
    if (f.road[m]) return 0.5;
    return 1 + bend.value((m % n) * 0.14, Math.floor(m / n) * 0.14) * 2.2 + Math.abs(f.height[m]! - f.height[k]!) * 2 + (f.range[m] ? 7 : 0) + (f.shore[m]! < 2 ? 1.5 : 0);
  });
}

function seaCells(f: MapField, a: number, b: number): number[] | null {
  const { n } = f, open = (k: number): boolean => f.kind[k] === KIND_SEA && f.shore[k]! >= 1.9;
  // only the outer sea links landmasses, not the lakes
  const dockOf = (from: number, taken: (k: number) => boolean): number => {
    let best = -1, d = Infinity;
    for (let k = 0; k < n * n; k++) if (open(k) && taken(k)) { const e = Math.hypot((k % n) - (from % n), Math.floor(k / n) - Math.floor(from / n)); if (e < d) { d = e; best = k; } }
    return best;
  };
  const outer = new Uint8Array(n * n), queue = [0];
  outer[0] = 1;
  for (let q = 0; q < queue.length; q++) { const k = queue[q]!, i = k % n; for (const m of [i ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n]) if (m >= 0 && m < n * n && !outer[m] && f.kind[m] === KIND_SEA) { outer[m] = 1; queue.push(m); } }
  const s = dockOf(a, (k) => outer[k] === 1), t = dockOf(b, (k) => outer[k] === 1);
  if (s < 0 || t < 0) return [a, b];
  const edge = (k: number): number => { const i = k % n, j = Math.floor(k / n); return Math.min(i, j, n - 1 - i, n - 1 - j); };
  const path = findCells(n, s, t, 1, (m) => (f.kind[m] !== KIND_SEA ? Infinity : 1 + (f.shore[m]! < 3 ? 2 : 0) + (edge(m) < 4 ? 4 : 0)));
  return path ? [a, ...path, b] : [a, s, t, b];
}

function mark(f: MapField, cells: readonly number[], kind: MapRoad['kind']): void {
  const { n } = f;
  if (kind === 'sea') { cells.forEach((k, s) => { if (f.kind[k] === KIND_SEA && s % 4 < 2) f.road[k] = ROAD_SEA; }); return; }
  const value = kind === 'road' ? ROAD_MAIN : ROAD_TRAIL;
  const paint = (k: number): void => { if (f.kind[k] === KIND_LAND && !f.plateau[k]) f.road[k] = Math.max(f.road[k]!, value); };
  cells.forEach((k, s) => {
    paint(k);
    const p = cells[s - 1];
    // a diagonal step gets a corner cell so the line stays connected
    if (p !== undefined && p % n !== k % n && Math.floor(p / n) !== Math.floor(k / n)) paint(Math.floor(p / n) * n + (k % n));
  });
}

function addBridges(f: MapField, cells: readonly number[], bridges: MapBridge[], lift: number): void {
  const at = (k: number): Vec2 => [((k % f.n) + 0.5) * CELL - f.size / 2, (Math.floor(k / f.n) + 0.5) * CELL - f.size / 2];
  for (let s = 1; s < cells.length - 1; s++) {
    if (f.kind[cells[s]!] !== KIND_RIVER) continue;
    let e = s;
    while (e < cells.length - 2 && f.kind[cells[e + 1]!] === KIND_RIVER) e++;
    const a = at(cells[s - 1]!), b = at(cells[e + 1]!), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = f.height[cells[s]!]! * CELL + lift;
    if (!bridges.some((o) => Math.hypot(o.position[0] - x, o.position[2] - z) < 2.4)) bridges.push({
      position: [x, y, z], rotation: ((Math.round((Math.atan2(b[0] - a[0], b[1] - a[1]) * 4) / Math.PI) * 45) + 360) % 180,
      length: Math.round(Math.max(2, Math.hypot(b[0] - a[0], b[1] - a[1]) + 1)),
    });
    s = e;
  }
}

/** Cell path to a short, rounded polyline in metres. */
function smooth(f: MapField, cells: readonly number[], lift: number): Vec3[] {
  const { n } = f, pts = cells.map((k): Vec2 => [k % n, Math.floor(k / n)]), out: Vec3[] = [];
  const push = (i: number, j: number): void => {
    const k = Math.round(j) * n + Math.round(i), level = f.kind[k] === KIND_RIVER ? f.height[k]! + 1 : f.height[k]!;
    out.push([Math.round(((i + 0.5) * CELL - f.size / 2) * 100) / 100 + 0, Math.round((level * CELL + lift) * 100) / 100, Math.round(((j + 0.5) * CELL - f.size / 2) * 100) / 100 + 0]);
  };
  for (let s = 0; s < pts.length; s += 2) {
    if (s === 0) { push(...pts[0]!); continue; }
    const w = pts.slice(Math.max(0, s - 1), s + 2);
    push(w.reduce((t, p) => t + p[0], 0) / w.length, w.reduce((t, p) => t + p[1], 0) / w.length);
  }
  if (pts.length % 2 === 0) push(...pts[pts.length - 1]!); else if (pts.length > 1) { out.pop(); push(...pts[pts.length - 1]!); }
  return out;
}
