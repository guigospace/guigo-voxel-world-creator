import { hasGenerator } from '../core/registry.js';
import type { SceneNode, TerrainEdit, TextureRef, Vec2 } from '../core/types.js';
import { resample, smoothLine } from '../terrain/polyline.js';
import { FORD_DEPTH } from '../terrain/edits.js';
import { Heap } from '../terrain/rivers.js';
import type { NavGrid } from './nav-grid.js';
import { siteExtent, siteGates, type GatePoint, type Site } from './sites.js';

export interface RoadOptions { width: number; texture: TextureRef; toEdge: number; loops: number }
export interface RoadLine { points: Vec2[]; width: number }
export interface RoadPlan { edits: TerrainEdit[]; bridges: SceneNode[]; lines: RoadLine[]; warnings: string[] }
const MAX_BRIDGE = 38;

/** Pairs of sites to connect: minimum spanning tree plus the most useful shortcuts. */
export function connect(points: readonly Vec2[], loops: number): [number, number][] {
  const n = points.length, dist = (a: number, b: number): number => Math.hypot(points[a]![0] - points[b]![0], points[a]![1] - points[b]![1]), edges: [number, number][] = [], inside = new Set(n ? [0] : []);
  while (inside.size < n) {
    let best: [number, number] = [0, 0], d = Infinity;
    for (const a of inside) for (let b = 0; b < n; b++) if (!inside.has(b) && dist(a, b) < d) { d = dist(a, b); best = [a, b]; }
    edges.push(best); inside.add(best[1]);
  }
  for (let k = 0; k < loops; k++) {
    // network distance between every pair (Floyd-Warshall; there are few sites)
    const net = points.map((_, i) => points.map((_q, j) => (i === j ? 0 : Infinity)));
    for (const [a, b] of edges) net[a]![b] = net[b]![a] = dist(a, b);
    for (let m = 0; m < n; m++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) net[i]![j] = Math.min(net[i]![j]!, net[i]![m]! + net[m]![j]!);
    let best: [number, number] | null = null, gain = 1.9;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const g = net[i]![j]! / (dist(i, j) || 1); if (g > gain) { gain = g; best = [i, j]; } }
    if (!best) break;
    edges.push(best);
  }
  return edges;
}

/** Plans roads between the entrances of the sites: shortest gentle routes that go round buildings and cross water by bridge. */
export class RoadPlanner {
  private readonly blocked: Uint8Array;
  private readonly road: Uint8Array;
  private readonly plan: RoadPlan = { edits: [], bridges: [], lines: [], warnings: [] };
  constructor(private readonly grid: NavGrid, sites: readonly Site[], private readonly options: RoadOptions) {
    const n = grid.nx * grid.nz;
    this.blocked = new Uint8Array(n); this.road = new Uint8Array(n);
    for (const s of sites) {
      const [w, d] = siteExtent(s), pad = options.width / 2 + 0.5;
      for (let i = 0; i < n; i++) if (Math.abs(grid.x(i) - s.x) < w / 2 + pad && Math.abs(grid.z(i) - s.z) < d / 2 + pad) this.blocked[i] = 1;
    }
  }
  private outside(g: GatePoint): Vec2 { const k = this.options.width / 2 + 1.5 + this.grid.cell; return [g.x + g.dx * k, g.z + g.dz * k]; }

  /** Dijkstra / A* over the grid. `goal` null = any dry cell of the map border. */
  private route(start: number, goal: number | null, waterCost: number): number[] | null {
    const g = this.grid, n = g.nx * g.nz, cost = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n), heap = new Heap(), C = g.cell;
    const border = (i: number): boolean => { const x = i % g.nx, z = Math.floor(i / g.nx); return x === 0 || z === 0 || x === g.nx - 1 || z === g.nz - 1; };
    cost[start] = 0; heap.push(0, start);
    while (heap.size) {
      const u = heap.pop();
      if (done[u]) continue;
      done[u] = 1;
      if (goal === null ? border(u) && !g.wet[u] : u === goal) { const path: number[] = []; for (let k = u; k >= 0; k = from[k]!) path.push(k); return path.reverse(); }
      const ux = u % g.nx, uz = Math.floor(u / g.nx);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const x = ux + dx, z = uz + dz, v = z * g.nx + x;
        if ((!dx && !dz) || x < 0 || z < 0 || x >= g.nx || z >= g.nz || done[v] || (this.blocked[v] && v !== goal)) continue;
        const wet = g.wet[v]!;
        if (wet && !Number.isFinite(waterCost)) continue;
        const len = (dx && dz ? Math.SQRT2 : 1) * C, grade = (g.height[v]! - g.height[u]!) / len;
        const c = cost[u]! + len * (1 + grade * grade * 45 + wet * waterCost + (goal !== null && border(v) ? 2 : 0)) * (this.road[v] ? 0.3 : 1);
        if (c < cost[v]!) { cost[v] = c; from[v] = u; heap.push(c + (goal === null ? 0 : Math.hypot(g.x(v) - g.x(goal), g.z(v) - g.z(goal)) * 0.3), v); }
      }
    }
    return null;
  }
  /** Stretches of a line that need a bridge, as index ranges of `line`; null when one is too long. */
  private spans(line: readonly Vec2[]): [number, number][] | null {
    const col = this.grid.terrain.columns, sea = col.field.waterLevel, out: [number, number][] = [];
    let start = -1, deep = false;
    for (let i = 0; i <= line.length; i++) {
      const c = i < line.length ? col.probe(...line[i]!) : null, depth = c ? Math.max(sea ?? -Infinity, Number.isNaN(c.water) ? -Infinity : c.water) - c.h : -1;
      if (depth > 0) { if (start < 0) { start = i; deep = false; } if (depth > FORD_DEPTH * 0.8) deep = true; } else if (start >= 0) {
        if (deep) out.push([Math.max(0, start - 3), Math.min(line.length - 1, i + 2)]);
        start = -1;
      }
    }
    // crossings a few steps apart (bends, islets) share one bridge
    const merged: [number, number][] = [];
    for (const s of out) { const last = merged[merged.length - 1]; if (last && s[0] - last[1] < 8) last[1] = s[1]; else merged.push(s); }
    return merged.some(([a, b]) => a === 0 || b === line.length - 1 || Math.hypot(line[a]![0] - line[b]![0], line[a]![1] - line[b]![1]) > MAX_BRIDGE) ? null : merged;
  }
  private lay(line: Vec2[], spans: [number, number][], width: number): void {
    const { plan, options } = this, r2 = (p: Vec2): Vec2 => [Math.round(p[0] * 10) / 10 + 0, Math.round(p[1] * 10) / 10 + 0];   // + 0 turns -0 into 0, as JSON does
    let from = 0;
    const piece = (a: number, b: number): void => { if (b <= a) return; const points = line.slice(a, b + 1).filter((_, i, l) => i % 4 === 0 || i === l.length - 1).map(r2); plan.edits.push({ type: 'path', points, width, texture: options.texture }); plan.lines.push({ points, width }); };
    for (const [a, b] of spans) {
      piece(from, a); from = b;
      const p = line[a]!, q = line[b]!, col = this.grid.terrain.columns, s = this.grid.terrain.voxelSize, x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, mid = col.probe(x, z), length = Math.min(40, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * 2) / 2);
      // between both banks, above the water; `resolveScene` brings the ground at each end to the height of the deck
      const ha = col.probe(...p).h, hb = col.probe(...q).h, surface = Number.isNaN(mid.water) ? col.field.waterLevel ?? -Infinity : mid.water, y = Math.round(Math.max(Math.min(ha, hb) + Math.abs(ha - hb) * 0.6, surface + 0.4) / s) * s;
      plan.bridges.push({ id: `bridge-${plan.bridges.length + 1}`, asset: 'bridge', position: [Math.round(x * 10) / 10 + 0, y + 0, Math.round(z * 10) / 10 + 0], rotation: (Math.round((Math.atan2(q[0] - p[0], q[1] - p[1]) * 180) / Math.PI) + 360) % 360,
        params: { length, width: Math.min(8, width + 0.6), style: width >= 4 ? 'stone' : 'wood', rise: Math.round(Math.min(2.5, length * 0.09) * 10) / 10, supports: Math.min(8, Math.ceil((y - mid.h + 0.5) * 2) / 2), seed: 1 }, tags: ['road'] });
      plan.lines.push({ points: [r2(p), r2(q)], width: width + 2 });
    }
    piece(from, line.length - 1);
  }
  /** Adds one road. Returns false when there is no way. */
  private add(a: GatePoint, b: GatePoint | null, width: number): boolean {
    const g = this.grid, start = g.at(...this.outside(a)), goal = b ? g.at(...this.outside(b)) : null, bridges = hasGenerator('bridge');
    for (const water of bridges ? [6, 25, Infinity] : [Infinity]) {
      const cells = this.route(start, goal, water);
      if (!cells) continue;
      // keep only the stretches that are not on an existing road, each one touching it at the ends
      const runs: number[][] = [];
      let run: number[] = [];
      cells.forEach((c, i) => {
        const old = this.road[c] === 1;
        if (!old) { if (!run.length && i > 0) run.push(cells[i - 1]!); run.push(c); } else if (run.length) { run.push(c); runs.push(run); run = []; }
      });
      if (run.length) runs.push(run);
      const lines: { line: Vec2[]; spans: [number, number][] }[] = [];
      for (const r of runs) {
        const pts: Vec2[] = r.filter((_, i) => i % 3 === 0 || i === r.length - 1).map((c) => [g.x(c), g.z(c)]);
        if (r[0] === start) pts.unshift([a.x - a.dx, a.z - a.dz], [a.x + a.dx * 2.5, a.z + a.dz * 2.5]);
        if (b && r[r.length - 1] === goal) pts.push([b.x + b.dx * 2.5, b.z + b.dz * 2.5], [b.x - b.dx, b.z - b.dz]);
        if (!b && r[r.length - 1] === cells[cells.length - 1]) { const e = pts[pts.length - 1]!; pts.push(Math.abs(e[0]) / g.width > Math.abs(e[1]) / g.depth ? [Math.sign(e[0]) * (g.width / 2 + 1), e[1]] : [e[0], Math.sign(e[1]) * (g.depth / 2 + 1)]); }
        const line = resample(smoothLine(pts, 3), 0.75), spans = this.spans(line);
        if (!spans) { lines.length = 0; break; }
        lines.push({ line, spans });
      }
      if (!lines.length && runs.length) continue;
      // gate stubs, also when the whole way was already a road
      for (const [gate, cell] of [[a, start], [b, goal]] as const) if (gate && cell !== null && this.road[cell] && !runs.some((r) => r[0] === cell || r[r.length - 1] === cell)) lines.push({ line: resample([[gate.x - gate.dx, gate.z - gate.dz], [g.x(cell), g.z(cell)]], 0.75), spans: [] });
      for (const l of lines) this.lay(l.line, l.spans, width);
      for (const c of cells) this.road[c] = 1;
      return true;
    }
    return false;
  }
  build(sites: readonly Site[]): RoadPlan {
    if (!sites.length) return this.plan;
    const used = new Map<GatePoint, number>(), gates = new Map(sites.map((s) => [s, siteGates(s)]));
    const pick = (s: Site, to: Vec2): GatePoint => gates.get(s)!.slice().sort((p, q) => Math.hypot(p.x + p.dx * 8 - to[0], p.z + p.dz * 8 - to[1]) - Math.hypot(q.x + q.dx * 8 - to[0], q.z + q.dz * 8 - to[1]))[0]!;
    const use = (p: GatePoint): GatePoint => { used.set(p, (used.get(p) ?? 0) + 1); return p; };
    for (const [i, j] of connect(sites.map((s) => [s.x, s.z]), this.options.loops)) {
      const a = sites[i]!, b = sites[j]!, main = a.settlement && b.settlement, ga = pick(a, [b.x, b.z]), gb = pick(b, [ga.x, ga.z]);
      if (this.add(ga, gb, main ? this.options.width : Math.max(2, this.options.width - 1))) { use(ga); use(gb); } else this.plan.warnings.push(`no road between ${a.id} and ${b.id} (water or cliffs in between)`);
    }
    // roads to the outside world, from the gates that are still free
    const exits = sites.flatMap((s) => gates.get(s)!.map((p) => ({ p, s }))).sort((p, q) => Number(q.s.settlement) - Number(p.s.settlement) || (used.get(p.p) ?? 0) - (used.get(q.p) ?? 0));
    for (const { p } of exits.slice(0, this.options.toEdge)) if (!this.add(p, null, this.options.width)) this.plan.warnings.push(`no road from ${p.site.id} to the edge of the map`);
    return this.plan;
  }
}
